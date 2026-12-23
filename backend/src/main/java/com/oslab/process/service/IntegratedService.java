package com.oslab.process.service;

import com.oslab.process.dto.IntegratedRequest;
import com.oslab.process.dto.IntegratedResult;

/** 在独立时钟和共享物理内存中执行一批进程，不修改其他实验。 */
public interface IntegratedService {
    /** 按选定调度算法执行指令，返回逐步访存、置换、释放和完成统计。 */
    IntegratedResult run(IntegratedRequest request);
}
