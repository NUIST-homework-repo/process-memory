package com.oslab.process.algorithm.memory;

import com.oslab.process.entity.ExecutionSlice;
import com.oslab.process.entity.IntegratedSimulation;
import com.oslab.process.entity.MemoryFrame;
import com.oslab.process.entity.PageTableEntry;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.List;
import java.util.function.ToIntFunction;

/** OPT 淘汰下次使用最晚的页。调用方根据未来的访问顺序提供位置，永不使用记为最大整数。 */
public class OptimalStrategy implements PageReplacementStrategy {
    private final ToIntFunction<PageTableEntry> nextUse;

    public OptimalStrategy(ToIntFunction<PageTableEntry> nextUse) {
        this.nextUse = nextUse;
    }

    /** 按全局调度顺序索引每个进程各页的访问时刻。空闲区间和计算指令不产生访存。 */
    public static OptimalStrategy forSchedule(IntegratedSimulation simulation, List<ExecutionSlice> timeline) {
        record Page(int pid, long number) {}
        var future = new HashMap<Page, ArrayDeque<Integer>>();
        int[] counters = new int[simulation.getProcesses().size()];
        int pageSize = simulation.getMemory().getPageSize();
        for (var slice : timeline) {
            if (slice.getPid() == null) continue;
            int pid = slice.getPid();
            var program = simulation.getProcess(pid).getInstructions();
            for (int t = slice.getStartTime(); t < slice.getEndTime(); t++) {
                Long address = program.get(counters[pid - 1]++).getVirtualAddress();
                if (address != null) {
                    future.computeIfAbsent(new Page(pid, address / pageSize), key -> new ArrayDeque<>()).add(t);
                }
            }
        }
        return new OptimalStrategy(page -> {
            var times = future.get(new Page(page.getPid(), page.getPageNumber()));
            while (!times.isEmpty() && times.getFirst() <= simulation.getClock()) times.removeFirst();
            return times.isEmpty() ? Integer.MAX_VALUE : times.getFirst();
        });
    }

    @Override
    public int selectVictim(List<MemoryFrame> frames) {
        int farthest = -1;
        int victim = 0;
        for (var frame : frames) {
            int next = nextUse.applyAsInt(frame.getPage());
            if (next > farthest) {
                farthest = next;
                victim = frame.getNumber();
            }
            if (next == Integer.MAX_VALUE) break;
        }
        return victim;
    }
}
