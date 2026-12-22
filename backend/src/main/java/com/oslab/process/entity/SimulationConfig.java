package com.oslab.process.entity;

import com.oslab.process.enums.PageReplacementAlgorithm;
import com.oslab.process.enums.SchedulingAlgorithm;

import java.util.Objects;

/** 一轮集成实验使用的调度与分页参数，进程输入由实验单独持有。 */
public class SimulationConfig {
    /** 选择下一个运行进程的算法。 */
    private final SchedulingAlgorithm scheduling;

    /** 内存已满时选择换出页的算法。 */
    private final PageReplacementAlgorithm replacement;

    /** 时间片轮转的每次分派时长，其他算法忽略此值。 */
    private final int quantum;

    /** 页和页框的大小，单位为字节。 */
    private final int pageSize;

    /** 全部进程共享的物理页框数。 */
    private final int frameCount;

    /** 记录实验参数，各次实验使用独立的物理内存。 */
    public SimulationConfig(SchedulingAlgorithm scheduling, PageReplacementAlgorithm replacement,
                            int quantum, int pageSize, int frameCount) {
        if (quantum <= 0 || pageSize <= 0 || frameCount <= 0) {
            throw new IllegalArgumentException("时间片、页大小和页框数必须为正数");
        }
        this.scheduling = Objects.requireNonNull(scheduling);
        this.replacement = Objects.requireNonNull(replacement);
        this.quantum = quantum;
        this.pageSize = pageSize;
        this.frameCount = frameCount;
    }

    /** 获取调度算法。 */
    public SchedulingAlgorithm getScheduling() {
        return scheduling;
    }

    /** 获取页面置换算法。 */
    public PageReplacementAlgorithm getReplacement() {
        return replacement;
    }

    /** 获取轮转时间片长度。 */
    public int getQuantum() {
        return quantum;
    }

    /** 获取页面大小。 */
    public int getPageSize() {
        return pageSize;
    }

    /** 获取物理页框数。 */
    public int getFrameCount() {
        return frameCount;
    }
}
