package com.oslab.process.entity;

import com.oslab.process.enums.SchedulingAlgorithm;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import static com.oslab.process.enums.ProcessState.*;

/** 一轮集成模拟的运行环境。外部策略提供进程和置换目标，本对象统一推进 CPU 与访存。 */
public class IntegratedSimulation {
    /** 本次实验采用的算法与参数。 */
    private final SimulationConfig config;

    /** 按输入顺序保存的独立进程副本，防止多轮比较相互影响。 */
    private final Map<Integer, Process> processes = new LinkedHashMap<>();

    /** 当前实验共享的物理页框。 */
    private final PhysicalMemory memory;

    /** 按时间先后排列的 CPU 占用区间。 */
    private final List<ExecutionSlice> timeline = new ArrayList<>();

    /** 按指令执行顺序保存的访存历史。 */
    private final List<MemoryAccess> accesses = new ArrayList<>();

    /** 最近一步因进程完成而释放的页框编号。 */
    private List<Integer> releasedFrames = List.of();

    /** 下一条指令开始执行的模拟时刻。 */
    private int clock;

    /** 当前持有 CPU 的进程，空闲时为 null。 */
    private Process running;

    /** 复制输入程序并保留各自的到达时刻，重置本轮执行状态。 */
    public IntegratedSimulation(SimulationConfig config, List<Process> inputs) {
        this.config = config;
        this.memory = new PhysicalMemory(config.getPageSize(), config.getFrameCount());
        for (Process input : inputs) {
            var pcb = input.getPcb();
            if ((config.getScheduling() == SchedulingAlgorithm.EDF || config.getScheduling() == SchedulingAlgorithm.LLF)
                    && pcb.getDeadline() == null) {
                throw new IllegalArgumentException("实时调度需要为每个进程提供截止时刻");
            }
            if (processes.putIfAbsent(pcb.getPid(), input.restart(pcb.getArrivalTime())) != null) {
                throw new IllegalArgumentException("同一实验中的 PID 不能重复");
            }
        }
    }

    /** 获取本轮实验的参数。 */
    public SimulationConfig getConfig() {
        return config;
    }

    /** 获取当前模拟时刻。 */
    public int getClock() {
        return clock;
    }

    /** 获取进程控制块快照，供调度策略读取。 */
    public List<ProcessControlBlock> getProcesses() {
        return processes.values().stream().map(Process::getPcb).toList();
    }

    /** 获取指定进程的程序和页表，供分析未来访存序列及当前映射。 */
    public Process getProcess(int pid) {
        Process process = processes.get(pid);
        if (process == null) {
            throw new IllegalArgumentException("进程不存在");
        }
        return process;
    }

    /** 获取本轮实验的物理内存。 */
    public PhysicalMemory getMemory() {
        return memory;
    }

    /** 获取已执行的调度时序。 */
    public List<ExecutionSlice> getTimeline() {
        return List.copyOf(timeline);
    }

    /** 获取访存和缺页记录。 */
    public List<MemoryAccess> getAccesses() {
        return List.copyOf(accesses);
    }

    /** 统计当前调度与访存结果。 */
    public SimulationMetrics getMetrics() {
        return new SimulationMetrics(getProcesses(), accesses);
    }

    /** 获取最近一步释放的页框，包含最后一条指令新调入又立即释放的页。 */
    public List<Integer> getReleasedFrames() {
        return releasedFrames;
    }

    /** 记录调度器指定的空闲区间，如等待下一批进程到达。 */
    public void idleUntil(int time) {
        if (time <= clock || processes.values().stream().anyMatch(p ->
                (p.getPcb().getState() == READY || p.getPcb().getState() == RUNNING)
                        && p.getPcb().getArrivalTime() < time)) {
            throw new IllegalStateException("空闲区间不能跨过可运行进程的到达时刻");
        }
        timeline.add(new ExecutionSlice(null, clock, time));
        releasedFrames = List.of();
        clock = time;
    }

    /** 执行一条指令并回收已完成进程的页框，返回本次访存记录，纯计算返回 null。 */
    public MemoryAccess executeTick(int pid, Integer victimFrame) {
        Process next = getProcess(pid);
        if (next.getPcb().getArrivalTime() > clock || (next != running && next.getPcb().getState() != READY)) {
            throw new IllegalStateException("进程尚未到达或不可运行");
        }
        boolean switched = next != running;
        if (switched) {
            next.changeState(RUNNING);
        }
        MemoryAccess access;
        try {
            access = next.executeTick(clock, memory, victimFrame);
        } catch (RuntimeException error) {
            if (switched) {
                next.changeState(READY);
            }
            throw error;
        }
        if (switched && running != null) {
            running.changeState(READY);
        }
        running = next;
        if (access != null) {
            accesses.add(access);
        }
        int start = clock;
        if (!timeline.isEmpty() && Objects.equals(timeline.get(timeline.size() - 1).getPid(), pid)) {
            start = timeline.remove(timeline.size() - 1).getStartTime();
        }
        clock++;
        timeline.add(new ExecutionSlice(pid, start, clock));
        releasedFrames = List.of();
        if (next.getPcb().getState() == COMPLETED) {
            releasedFrames = memory.release(next.getPageTable());
            running = null;
        }
        return access;
    }
}
