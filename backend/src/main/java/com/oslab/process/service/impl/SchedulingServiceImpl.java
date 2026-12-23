package com.oslab.process.service.impl;

import com.oslab.process.algorithm.scheduling.*;
import com.oslab.process.dto.ScheduleRequest;
import com.oslab.process.dto.ScheduleResult;
import com.oslab.process.entity.ExecutionSlice;
import com.oslab.process.entity.Process;
import com.oslab.process.entity.ProcessControlBlock;
import com.oslab.process.entity.SimulationMetrics;
import com.oslab.process.enums.SchedulingAlgorithm;
import com.oslab.process.service.SchedulingService;
import com.oslab.process.tools.SimulationException;
import org.springframework.stereotype.Service;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

import static com.oslab.process.enums.ProcessState.*;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Service
public class SchedulingServiceImpl implements SchedulingService {
    @Override
    public List<ScheduleResult> compare(ScheduleRequest request) {
        List<ProcessControlBlock> inputs = new ArrayList<>();
        for (var job : request.processes()) {
            int pid = inputs.size() + 1;
            if (job.deadline() < job.arrivalTime()) {
                throw new SimulationException(BAD_REQUEST, "第 " + pid + " 个进程的截止时刻不能早于到达时刻");
            }
            inputs.add(new ProcessControlBlock(pid, job.name().strip(), 1, job.totalTime(), 1,
                    job.arrivalTime(), job.deadline()));
        }
        return Arrays.stream(SchedulingAlgorithm.values())
                .map(algorithm -> run(inputs, algorithm, request.quantum())).toList();
    }

    @Override
    public ScheduleResult run(List<ProcessControlBlock> inputs, SchedulingAlgorithm algorithm, int quantum) {
        SchedulingStrategy strategy = switch (algorithm) {
            case FCFS -> new FirstComeFirstServedStrategy();
            case SJF -> new ShortestJobFirstStrategy();
            case RR -> new RoundRobinStrategy(quantum);
            case EDF -> new EarliestDeadlineFirstStrategy();
            case LLF -> new LeastLaxityFirstStrategy();
        };
        var processes = inputs.stream().map(Process::new).toList();
        var pending = new ArrayDeque<>(inputs.stream()
                .sorted(Comparator.comparingInt(ProcessControlBlock::getArrivalTime)).toList());
        var ready = new ArrayList<ProcessControlBlock>();
        var timeline = new ArrayList<ExecutionSlice>();
        int clock = 0;
        int start = 0;
        Process running = null;
        while (running != null || !pending.isEmpty() || !ready.isEmpty()) {
            if (running == null && ready.isEmpty() && pending.getFirst().getArrivalTime() > clock) {
                int arrival = pending.getFirst().getArrivalTime();
                timeline.add(new ExecutionSlice(null, clock, arrival));
                clock = arrival;
            }
            while (!pending.isEmpty() && pending.getFirst().getArrivalTime() <= clock) {
                ready.add(pending.removeFirst());
            }
            if (running != null && strategy.shouldYield(clock - start)) {
                timeline.add(new ExecutionSlice(running.getPcb().getPid(), start, clock));
                running.changeState(READY);
                ready.add(running.getPcb());
                running = null;
            }
            if (!ready.isEmpty()) {
                var candidate = running == null ? strategy.selectNext(ready)
                        : strategy.preemptingProcess(running.getPcb(), ready);
                if (candidate != null) {
                    if (running != null) {
                        timeline.add(new ExecutionSlice(running.getPcb().getPid(), start, clock));
                        running.changeState(READY);
                        ready.add(running.getPcb());
                    }
                    ready.remove(candidate);
                    running = processes.get(candidate.getPid() - 1);
                    running.changeState(RUNNING);
                    start = clock;
                }
            }
            running.executeTick(clock);
            clock++;
            if (running.getPcb().getState() == COMPLETED) {
                timeline.add(new ExecutionSlice(running.getPcb().getPid(), start, clock));
                running = null;
            }
        }
        var finished = processes.stream().map(Process::getPcb).toList();
        var metrics = new SimulationMetrics(finished, List.of());
        long missed = finished.stream().filter(p -> p.getDeadline() != null && p.getFinishTime() > p.getDeadline()).count();
        return new ScheduleResult(algorithm, timeline, finished.stream().map(ScheduleResult.Completion::from).toList(),
                metrics.getAverageTurnaroundTime(),
                metrics.getAverageWeightedTurnaroundTime(), missed);
    }
}
