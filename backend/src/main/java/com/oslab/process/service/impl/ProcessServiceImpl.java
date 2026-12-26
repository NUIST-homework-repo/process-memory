package com.oslab.process.service.impl;

import com.oslab.process.algorithm.scheduling.SchedulingStrategy;
import com.oslab.process.dto.CreateProcess;
import com.oslab.process.dto.ProcessConfig;
import com.oslab.process.dto.SimulationView;
import com.oslab.process.dto.SimulationView.Event;
import com.oslab.process.entity.Process;
import com.oslab.process.entity.ProcessControlBlock;
import com.oslab.process.service.ProcessService;
import com.oslab.process.tools.SimulationException;
import org.springframework.stereotype.Service;
import org.springframework.web.context.annotation.SessionScope;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.oslab.process.enums.ProcessState.*;
import static org.springframework.http.HttpStatus.*;

@Service
@SessionScope
public class ProcessServiceImpl implements ProcessService {
    private final SchedulingStrategy scheduler;
    private static final int MAX_EVENTS = 100;
    private static final int MAX_HISTORY = 200;

    private final Map<Integer, Process> processes = new LinkedHashMap<>();
    private final Deque<Integer> ready = new ArrayDeque<>();
    private final Deque<Event> events = new ArrayDeque<>();
    private final Deque<StateSnapshot> history = new ArrayDeque<>();
    private Integer running;
    private int nextPid = 1;
    private int clock;
    private int sliceUsed;

    private record StateSnapshot(
            List<ProcessControlBlock> processes,
            List<Integer> ready,
            List<Event> events,
            Integer running,
            int nextPid,
            int clock,
            int sliceUsed
    ) {
    }

    public ProcessServiceImpl(SchedulingStrategy scheduler) {
        this.scheduler = scheduler;
        demo();
    }

    @Override
    public synchronized SimulationView snapshot() {
        return new SimulationView(clock, scheduler.quantum(), sliceUsed,
                processes.values().stream().map(Process::getPcb).toList(),
                List.copyOf(ready), List.copyOf(events), !history.isEmpty());
    }

    @Override
    public synchronized ProcessConfig exportConfig() {
        if (processes.isEmpty()) {
            throw new SimulationException(CONFLICT, "请先创建进程再导出配置");
        }
        return new ProcessConfig(processes.values().stream().map(Process::getPcb)
                .map(p -> new CreateProcess(p.getName(), p.getPriority(), p.getTotalTime(), p.getMemoryMb()))
                .toList());
    }

    @Override
    public synchronized SimulationView importConfig(ProcessConfig config) {
        var replacement = new LinkedHashMap<Integer, Process>();
        for (var request : config.processes()) {
            int pid = replacement.size() + 1;
            replacement.put(pid, newProcess(pid, request, 0));
        }
        rewind();
        processes.clear();
        processes.putAll(replacement);
        nextPid = processes.size() + 1;
        ready.addAll(processes.keySet());
        recordEvent("已导入 " + processes.size() + " 个进程");
        dispatch();
        return snapshot();
    }

    private Process newProcess(int pid, CreateProcess request, int arrivalTime) {
        var pcb = new ProcessControlBlock(pid, request.name().strip(), request.priority(),
                request.totalTime(), request.memoryMb(), arrivalTime, null);
        return new Process(pcb);
    }

    @Override
    public synchronized SimulationView create(CreateProcess request) {
        if (processes.size() >= ProcessConfig.MAX_PROCESSES) {
            throw new SimulationException(CONFLICT, "最多保留 100 个进程，请先移除部分进程");
        }
        recordHistory();
        var process = newProcess(nextPid++, request, clock);
        processes.put(process.getPcb().getPid(), process);
        enqueue(process);
        log(process.getPcb(), "创建并进入就绪队列");
        dispatch();
        return snapshot();
    }

    @Override
    public synchronized SimulationView step() {
        if (running == null) {
            throw new SimulationException(CONFLICT, "CPU 空闲，请先创建或唤醒进程");
        }
        recordHistory();
        var process = processes.get(running);
        process.executeTick(clock);
        var pcb = process.getPcb();
        clock++;
        sliceUsed++;
        if (pcb.getState() == COMPLETED) {
            log(pcb, "执行完成");
            release();
        } else if (scheduler.shouldYield(sliceUsed)) {
            log(pcb, "时间片用尽，返回就绪队列");
            enqueue(process);
            release();
        }
        return snapshot();
    }

    @Override
    public synchronized SimulationView stepBack() {
        if (history.isEmpty()) {
            throw new SimulationException(CONFLICT, "当前已是初始状态，无法继续回退");
        }
        restore(history.removeLast());
        return snapshot();
    }

    @Override
    public synchronized SimulationView block(int pid) {
        var process = find(pid);
        var pcb = process.getPcb();
        if (pcb.getState() != RUNNING) {
            throw new SimulationException(CONFLICT, "只能阻塞正在运行的进程");
        }
        recordHistory();
        process.changeState(BLOCKED);
        log(pcb, "等待 I/O，进入阻塞队列");
        release();
        return snapshot();
    }

    @Override
    public synchronized SimulationView wake(int pid) {
        var process = find(pid);
        var pcb = process.getPcb();
        if (pcb.getState() != BLOCKED) {
            throw new SimulationException(CONFLICT, "只能唤醒阻塞中的进程");
        }
        recordHistory();
        enqueue(process);
        log(pcb, "I/O 完成，唤醒并进入就绪队列");
        dispatch();
        return snapshot();
    }

    @Override
    public synchronized SimulationView terminate(int pid) {
        var process = find(pid);
        var pcb = process.getPcb();
        if (pcb.getState() == COMPLETED || pcb.getState() == TERMINATED) {
            throw new SimulationException(CONFLICT, "该进程已结束");
        }
        recordHistory();
        process.changeState(TERMINATED);
        log(pcb, "被手动终止");
        detach(pcb);
        return snapshot();
    }

    @Override
    public synchronized SimulationView remove(int pid) {
        var process = find(pid);
        var pcb = process.getPcb();
        recordHistory();
        processes.remove(pid);
        log(pcb, "已移除");
        detach(pcb);
        return snapshot();
    }

    @Override
    public synchronized SimulationView reset() {
        rewind();
        processes.replaceAll((pid, process) -> process.restart(0));
        ready.addAll(processes.keySet());
        recordEvent("时钟和进程进度已重置");
        dispatch();
        return snapshot();
    }

    @Override
    public synchronized SimulationView clear() {
        rewind();
        processes.clear();
        nextPid = 1;
        return snapshot();
    }

    @Override
    public synchronized SimulationView demo() {
        clear();
        create(new CreateProcess("代码编译", 2, 12, 256));
        create(new CreateProcess("数据处理", 3, 8, 128));
        create(new CreateProcess("文件读取", 1, 6, 64));
        create(new CreateProcess("网络请求", 4, 10, 96));
        create(new CreateProcess("图像渲染", 2, 16, 512));
        history.clear();
        for (int i = 0; i < 15; i++) {
            if (clock == 8) {
                block(running);
            }
            step();
        }
        return snapshot();
    }

    private void rewind() {
        ready.clear();
        events.clear();
        history.clear();
        clock = 0;
        sliceUsed = 0;
        running = null;
    }

    private void recordHistory() {
        if (history.size() >= MAX_HISTORY) {
            history.removeFirst();
        }
        history.addLast(new StateSnapshot(
                processes.values().stream().map(Process::getPcb).toList(),
                List.copyOf(ready),
                List.copyOf(events),
                running,
                nextPid,
                clock,
                sliceUsed
        ));
    }

    private void restore(StateSnapshot previous) {
        processes.clear();
        for (var pcb : previous.processes()) {
            processes.put(pcb.getPid(), new Process(pcb));
        }
        ready.clear();
        ready.addAll(previous.ready());
        events.clear();
        events.addAll(previous.events());
        running = previous.running();
        nextPid = previous.nextPid();
        clock = previous.clock();
        sliceUsed = previous.sliceUsed();
    }

    private void enqueue(Process process) {
        if (process.getPcb().getState() != READY) {
            process.changeState(READY);
        }
        ready.addLast(process.getPcb().getPid());
    }

    private void dispatch() {
        if (running != null || ready.isEmpty()) {
            return;
        }
        var next = scheduler.selectNext(ready.stream().map(processes::get).map(Process::getPcb).toList());
        running = next.getPid();
        ready.remove(running);
        var process = processes.get(running);
        process.changeState(RUNNING);
        log(process.getPcb(), "获得 CPU，开始运行");
    }

    private void release() {
        running = null;
        sliceUsed = 0;
        dispatch();
    }

    private void detach(ProcessControlBlock pcb) {
        ready.remove(pcb.getPid());
        if (pcb.getState() == RUNNING) {
            release();
        }
    }

    private Process find(int pid) {
        var process = processes.get(pid);
        if (process == null) {
            throw new SimulationException(NOT_FOUND, "未找到对应进程");
        }
        return process;
    }

    private void log(ProcessControlBlock pcb, String message) {
        recordEvent("P%02d · %s %s".formatted(pcb.getPid(), pcb.getName(), message));
    }

    private void recordEvent(String message) {
        events.addFirst(new Event(clock, message));
        if (events.size() > MAX_EVENTS) {
            events.removeLast();
        }
    }
}
