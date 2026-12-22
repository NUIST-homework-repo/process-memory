package com.oslab.process.algorithm.scheduling;

import com.oslab.process.entity.ProcessControlBlock;
import org.springframework.stereotype.Component;
import java.util.List;

/** 时间片轮转。进程模拟默认使用 3 ticks，调度实验可独立设置时间片。 */
@Component
public class RoundRobinStrategy implements SchedulingStrategy {
    private final int quantum;

    public RoundRobinStrategy() {
        this(3);
    }

    public RoundRobinStrategy(int quantum) {
        if (quantum < 1) {
            throw new IllegalArgumentException("时间片必须为正数");
        }
        this.quantum = quantum;
    }

    @Override
    public ProcessControlBlock selectNext(List<ProcessControlBlock> ready) {
        return ready.get(0);
    }

    @Override
    public boolean shouldYield(int sliceUsed) {
        return sliceUsed >= quantum;
    }

    @Override
    public int quantum() {
        return quantum;
    }
}
