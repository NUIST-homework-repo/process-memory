package com.oslab.process.algorithm.scheduling;

import com.oslab.process.entity.ProcessControlBlock;

/** EDF 优先运行绝对截止时刻最早的进程。 */
public class EarliestDeadlineFirstStrategy extends RealTimeStrategy {
    @Override
    protected int rank(ProcessControlBlock pcb) {
        return pcb.getDeadline();
    }
}
