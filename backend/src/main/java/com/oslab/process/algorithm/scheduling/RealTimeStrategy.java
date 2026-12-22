package com.oslab.process.algorithm.scheduling;

import com.oslab.process.entity.ProcessControlBlock;
import java.util.Comparator;
import java.util.List;

/** 实时调度只在候选进程更紧急时抢占，避免相同紧迫度下的无效切换。 */
public abstract class RealTimeStrategy implements SchedulingStrategy {
    /** 排序值越小，进程越紧急。 */
    protected abstract int rank(ProcessControlBlock pcb);

    @Override
    public ProcessControlBlock selectNext(List<ProcessControlBlock> ready) {
        return ready.stream().min(Comparator.comparingInt(this::rank)
                .thenComparingInt(ProcessControlBlock::getArrivalTime)
                .thenComparingInt(ProcessControlBlock::getPid)).orElseThrow();
    }

    @Override
    public ProcessControlBlock preemptingProcess(ProcessControlBlock running, List<ProcessControlBlock> ready) {
        var candidate = selectNext(ready);
        return rank(candidate) < rank(running) ? candidate : null;
    }
}
