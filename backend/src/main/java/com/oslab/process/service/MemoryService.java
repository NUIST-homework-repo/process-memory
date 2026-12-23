package com.oslab.process.service;

import com.oslab.process.dto.MemoryRequest;
import com.oslab.process.dto.MemoryResult;
import java.util.List;

/** 请求分页实验服务，每次实验使用独立的进程、页表与物理内存。 */
public interface MemoryService {
    /** 在相同访存序列上比较 OPT、LRU 与 Clock，返回逐步映射、回收结果和缺页统计。 */
    List<MemoryResult> compare(MemoryRequest request);
}
