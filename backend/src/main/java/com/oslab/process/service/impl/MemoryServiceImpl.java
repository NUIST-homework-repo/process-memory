package com.oslab.process.service.impl;

import com.oslab.process.algorithm.memory.*;
import com.oslab.process.dto.MemoryRequest;
import com.oslab.process.dto.MemoryResult;
import com.oslab.process.entity.*;
import com.oslab.process.entity.Process;
import com.oslab.process.enums.InstructionType;
import com.oslab.process.enums.PageReplacementAlgorithm;
import com.oslab.process.enums.ProcessState;
import com.oslab.process.service.MemoryService;
import com.oslab.process.tools.SimulationException;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Service
public class MemoryServiceImpl implements MemoryService {
    @Override
    public List<MemoryResult> compare(MemoryRequest request) {
        var program = new ArrayList<Instruction>();
        long limit = (long) request.memoryMb() << 20;
        for (var input : request.instructions()) {
            if (input.virtualAddress() >= limit) {
                throw new SimulationException(BAD_REQUEST, "第 " + (program.size() + 1)
                        + " 条指令越界，虚拟地址应在 0 至 " + (limit - 1) + " 之间");
            }
            program.add(new Instruction(InstructionType.valueOf(input.type()), input.virtualAddress()));
        }
        return Arrays.stream(PageReplacementAlgorithm.values())
                .map(algorithm -> run(request, program, algorithm)).toList();
    }

    private MemoryResult run(MemoryRequest request, List<Instruction> program, PageReplacementAlgorithm algorithm) {
        var pcb = new ProcessControlBlock(1, "访存进程", 1, program.size(), request.memoryMb(), 0, null);
        var process = new Process(pcb, program);
        var memory = new PhysicalMemory(request.pageSize(), request.frameCount());
        var frames = memory.getFrames();
        var table = process.getPageTable();
        PageReplacementStrategy strategy = switch (algorithm) {
            case OPT -> new OptimalStrategy(page -> nextUse(process, page.getPageNumber(), memory.getPageSize()));
            case LRU -> new LruStrategy();
            case CLOCK -> new ClockStrategy();
        };
        var steps = new ArrayList<MemoryResult.Step>();
        process.changeState(ProcessState.RUNNING);
        for (int clock = 0; clock < program.size(); clock++) {
            var page = table.lookup(process.nextInstruction().getVirtualAddress() / memory.getPageSize());
            Integer victim = null;
            if ((page == null || !page.isPresent()) && frames.stream().noneMatch(MemoryFrame::isFree)) {
                victim = strategy.selectVictim(frames);
            }
            var access = process.executeTick(clock, memory, victim);
            if (access.isPageFault()) strategy.onLoad(access.getFrameNumber(), frames.size());
            var snapshot = frames.stream().filter(f -> !f.isFree()).map(MemoryResult.Frame::from).toList();
            steps.add(new MemoryResult.Step(access, snapshot, strategy.hand()));
        }
        var occupied = frames.stream().filter(f -> !f.isFree()).toList();
        memory.release(table);
        var released = occupied.stream().filter(MemoryFrame::isFree).map(MemoryFrame::getNumber).toList();
        var accesses = steps.stream().map(MemoryResult.Step::access).toList();
        var metrics = new SimulationMetrics(List.of(process.getPcb()), accesses);
        return new MemoryResult(algorithm, steps, metrics.getFaultCount(), metrics.getFaultRate(),
                accesses.stream().filter(a -> a.getEvictedPage() != null).count(),
                accesses.stream().filter(MemoryAccess::isWriteBack).count(), released);
    }

    private int nextUse(Process process, long page, int pageSize) {
        var instructions = process.getInstructions();
        for (int i = process.getPcb().getProgramCounter() + 1; i < instructions.size(); i++) {
            if (instructions.get(i).getVirtualAddress() / pageSize == page) return i;
        }
        return Integer.MAX_VALUE;
    }
}
