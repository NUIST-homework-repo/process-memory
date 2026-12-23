package com.oslab.process.dto;

import com.oslab.process.entity.MemoryAccess;
import com.oslab.process.entity.MemoryFrame;
import com.oslab.process.entity.SimulationMetrics;
import java.util.List;

/** 一轮集成模拟的调度结果、逐步内存变化及整轮指标。 */
public record IntegratedResult(
        /** CPU 分派区间、各进程完成情况及调度指标。 */
        ScheduleResult schedule,
        /** 每条指令或连续空闲区间对应一步。 */
        List<Step> steps,
        /** 完成进程、周转时间及访存统计。 */
        SimulationMetrics metrics,
        /** 内存已满而换出页面的次数。 */
        long replacementCount,
        /** 换出脏页的次数，退出回收不计写回。 */
        long writeBackCount
) {
    /** 一步执行后的快照，区间包含起点，不包含终点。 */
    public record Step(
            /** 本步开始时刻。 */
            int startTime,
            /** 执行后的模拟时钟。 */
            int endTime,
            /** 执行指令的进程编号，空闲时为空。 */
            Integer pid,
            /** 读写结果，纯计算和空闲时为空。 */
            MemoryAccess access,
            /** 进程退出回收后仍被占用的页框。 */
            List<Frame> frames,
            /** 本步完成时释放的页框编号。 */
            List<Integer> releasedFrames,
            /** Clock 下一次扫描起点，其他策略为空。 */
            Integer hand
    ) {}

    /** 复制驻留页的状态，保留页号所属的进程以区分不同地址空间。 */
    public record Frame(
            /** 页框编号。 */
            int number,
            /** 所属进程编号。 */
            int pid,
            /** 本进程的虚拟页号。 */
            long pageNumber,
            /** Clock 访问位。 */
            boolean referenced,
            /** 页是否已修改。 */
            boolean dirty,
            /** 最近一次访问开始时的全局时钟。 */
            int lastAccessTime
    ) {
        /** 从已占用的物理页框生成不可变快照。 */
        public static Frame from(MemoryFrame frame) {
            var page = frame.getPage();
            return new Frame(frame.getNumber(), page.getPid(), page.getPageNumber(),
                    page.isReferenced(), page.isDirty(), page.getLastAccessTime());
        }
    }
}
