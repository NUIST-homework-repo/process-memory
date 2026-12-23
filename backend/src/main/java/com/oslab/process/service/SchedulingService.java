package com.oslab.process.service;

import com.oslab.process.dto.ScheduleRequest;
import com.oslab.process.dto.ScheduleResult;
import com.oslab.process.entity.ProcessControlBlock;
import com.oslab.process.enums.SchedulingAlgorithm;
import java.util.List;

/** 在独立的模拟时钟上对比各算法，保持进程模拟模块的会话不变。 */
public interface SchedulingService {
    /** 为每个算法重新创建相同的一批进程，返回时序和性能指标。 */
    List<ScheduleResult> compare(ScheduleRequest request);
    /** 对按 PID 从 1 依次编号的初始进程执行指定算法，供调度对比和集成模拟共用。 */
    ScheduleResult run(List<ProcessControlBlock> inputs, SchedulingAlgorithm algorithm, int quantum);
}
