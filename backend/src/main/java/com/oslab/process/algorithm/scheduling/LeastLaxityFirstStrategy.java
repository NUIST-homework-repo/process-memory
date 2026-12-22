package com.oslab.process.algorithm.scheduling;

import com.oslab.process.entity.ProcessControlBlock;

/** LLF 每个 tick 重算松弛度排序。同一时刻所有候选项都减去相同的时钟值，可省略该项。 */
public class LeastLaxityFirstStrategy extends RealTimeStrategy {
    @Override
    protected int rank(ProcessControlBlock pcb) {
        return pcb.getDeadline() - pcb.getRemainingTime();
    }
}
