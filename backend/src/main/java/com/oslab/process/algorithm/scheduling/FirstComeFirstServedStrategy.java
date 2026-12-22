package com.oslab.process.algorithm.scheduling;

import com.oslab.process.entity.ProcessControlBlock;
import java.util.List;

/** FCFS 按入队顺序分派，运行至完成。 */
public class FirstComeFirstServedStrategy implements SchedulingStrategy {
    @Override
    public ProcessControlBlock selectNext(List<ProcessControlBlock> ready) {
        return ready.get(0);
    }
}
