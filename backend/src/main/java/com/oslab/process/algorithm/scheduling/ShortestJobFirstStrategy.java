package com.oslab.process.algorithm.scheduling;

import com.oslab.process.entity.ProcessControlBlock;
import java.util.Comparator;
import java.util.List;

/** 非抢占式 SJF 只在 CPU 空闲时选择已就绪的最短作业，等长时保持入队顺序。 */
public class ShortestJobFirstStrategy implements SchedulingStrategy {
    @Override
    public ProcessControlBlock selectNext(List<ProcessControlBlock> ready) {
        return ready.stream().min(Comparator.comparingInt(ProcessControlBlock::getTotalTime)).orElseThrow();
    }
}
