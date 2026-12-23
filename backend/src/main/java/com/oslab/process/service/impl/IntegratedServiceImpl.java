package com.oslab.process.service.impl;

import com.oslab.process.algorithm.memory.*;
import com.oslab.process.dto.IntegratedRequest;
import com.oslab.process.dto.IntegratedResult;
import com.oslab.process.entity.*;
import com.oslab.process.entity.Process;
import com.oslab.process.enums.InstructionType;
import com.oslab.process.service.IntegratedService;
import com.oslab.process.service.SchedulingService;
import com.oslab.process.tools.SimulationException;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

import static com.oslab.process.enums.SchedulingAlgorithm.*;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Service
public class IntegratedServiceImpl implements IntegratedService {
    private final SchedulingService scheduler;

    public IntegratedServiceImpl(SchedulingService scheduler) {
        this.scheduler = scheduler;
    }

    @Override
    public IntegratedResult run(IntegratedRequest request) {
        var config = new SimulationConfig(request.scheduling(), request.replacement(),
                request.quantum(), request.pageSize(), request.frameCount());
        var simulation = new IntegratedSimulation(config, programs(request));
        var schedule = scheduler.run(simulation.getProcesses(), config.getScheduling(), config.getQuantum());
        PageReplacementStrategy strategy = switch (config.getReplacement()) {
            case OPT -> OptimalStrategy.forSchedule(simulation, schedule.timeline());
            case LRU -> new LruStrategy();
            case CLOCK -> new ClockStrategy();
        };
        var memory = simulation.getMemory();
        var steps = new ArrayList<IntegratedResult.Step>();
        for (var slice : schedule.timeline()) {
            Integer pid = slice.getPid();
            if (pid == null) {
                simulation.idleUntil(slice.getEndTime());
                steps.add(new IntegratedResult.Step(slice.getStartTime(), slice.getEndTime(), null,
                        null, List.of(), List.of(), strategy.hand()));
                continue;
            }
            var process = simulation.getProcess(pid);
            while (simulation.getClock() < slice.getEndTime()) {
                int start = simulation.getClock();
                var access = simulation.executeTick(pid, strategy.victimFor(process, memory));
                if (access != null && access.isPageFault()) {
                    strategy.onLoad(access.getFrameNumber(), config.getFrameCount());
                }
                var frames = memory.getFrames().stream().filter(frame -> !frame.isFree())
                        .map(IntegratedResult.Frame::from).toList();
                steps.add(new IntegratedResult.Step(start, simulation.getClock(), pid, access,
                        frames, simulation.getReleasedFrames(), strategy.hand()));
            }
        }
        var accesses = simulation.getAccesses();
        return new IntegratedResult(schedule, steps, simulation.getMetrics(),
                accesses.stream().filter(a -> a.getEvictedPid() != null).count(),
                accesses.stream().filter(MemoryAccess::isWriteBack).count());
    }

    private List<Process> programs(IntegratedRequest request) {
        if (request.processes().stream().mapToInt(p -> p.instructions().size()).sum() > 512) {
            throw new SimulationException(BAD_REQUEST, "所有进程合计最多 512 条指令");
        }
        var inputs = new ArrayList<Process>();
        for (var job : request.processes()) {
            int pid = inputs.size() + 1;
            String prefix = "第 " + pid + " 个进程";
            if (job.deadline() == null && (request.scheduling() == EDF || request.scheduling() == LLF)) {
                throw new SimulationException(BAD_REQUEST, prefix + "需要设置截止时刻");
            }
            if (job.deadline() != null && job.deadline() < job.arrivalTime()) {
                throw new SimulationException(BAD_REQUEST, prefix + "的截止时刻不能早于到达时刻");
            }
            long limit = (long) job.memoryMb() << 20;
            var program = new ArrayList<Instruction>();
            for (var op : job.instructions()) {
                String location = prefix + "的第 " + (program.size() + 1) + " 条指令";
                if (op.type() == InstructionType.COMPUTE) {
                    if (op.virtualAddress() != null) {
                        throw new SimulationException(BAD_REQUEST, location + "为计算指令，不能填写地址");
                    }
                    program.add(Instruction.COMPUTE);
                } else {
                    if (op.virtualAddress() == null || op.virtualAddress() >= limit) {
                        throw new SimulationException(BAD_REQUEST, location + "的地址应在 0 至 " + (limit - 1) + " 之间");
                    }
                    program.add(new Instruction(op.type(), op.virtualAddress()));
                }
            }
            var pcb = new ProcessControlBlock(pid, job.name().strip(), 1, program.size(),
                    job.memoryMb(), job.arrivalTime(), job.deadline());
            inputs.add(new Process(pcb, program));
        }
        return inputs;
    }
}
