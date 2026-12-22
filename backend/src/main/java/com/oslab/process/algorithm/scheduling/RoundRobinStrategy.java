package com.oslab.process.algorithm.scheduling;

import com.oslab.process.entity.ProcessControlBlock;
import org.springframework.stereotype.Component;

import java.util.List;

/** 时间片轮转。每次选取队首，时间片耗尽后将未完成进程交回队尾。 */
@Component
public class RoundRobinStrategy implements SchedulingStrategy {
    private static final int QUANTUM = 3;

    @Override
    public ProcessControlBlock selectNext(List<ProcessControlBlock> ready) {
        return ready.get(0);
    }

    @Override
    public boolean shouldYield(int sliceUsed) {
        return sliceUsed >= QUANTUM;
    }

    @Override
    public int quantum() {
        return QUANTUM;
    }
}
