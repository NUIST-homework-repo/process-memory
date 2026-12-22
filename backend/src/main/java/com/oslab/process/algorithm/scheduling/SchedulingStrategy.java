package com.oslab.process.algorithm.scheduling;

import com.oslab.process.entity.ProcessControlBlock;
import java.util.List;

/** 调度策略只做选择，进程表和队列由模拟服务维护。 */
public interface SchedulingStrategy {
    /** 从按入队顺序排列的非空就绪列表中选择下一个进程。 */
    ProcessControlBlock selectNext(List<ProcessControlBlock> ready);

    /** 判断当前进程执行一个 tick 后是否应让出 CPU。 */
    boolean shouldYield(int sliceUsed);

    /** 返回每次分派的时间片长度，单位为 tick。 */
    int quantum();
}
