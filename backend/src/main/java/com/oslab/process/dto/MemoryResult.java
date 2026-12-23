package com.oslab.process.dto;

import com.oslab.process.entity.MemoryAccess;
import com.oslab.process.entity.MemoryFrame;
import com.oslab.process.enums.PageReplacementAlgorithm;
import java.util.List;

/** 一种页面置换算法的访存回放与整轮统计。 */
public record MemoryResult(
        /** 本轮采用的置换算法。 */
        PageReplacementAlgorithm algorithm,
        /** 每条指令完成后、进程退出前的内存快照。 */
        List<Step> steps,
        /** 包含首次调入在内的缺页总数。 */
        long faultCount,
        /** 缺页次数除以访存次数。 */
        double faultRate,
        /** 因页框不足而换出原页面的次数。 */
        long replacementCount,
        /** 换出脏页时发生的写回次数。 */
        long writeBackCount,
        /** 进程退出时回收的页框编号，回收不计入缺页或置换。 */
        List<Integer> releasedFrames
) {
    /** 记录地址转换和访存完成后的映射，不保留可变页表项引用。 */
    public record Step(
            /** 本次访存的地址、命中、缺页和换出信息。 */
            MemoryAccess access,
            /** 仅保存已占用页框，其余编号均为空闲。 */
            List<Frame> frames,
            /** Clock 下一次扫描位置，其他算法为 null。 */
            Integer hand
    ) {}

    /** 驻留页面在某一步完成时的状态。 */
    public record Frame(
            /** 物理页框号。 */
            int number,
            /** 进程虚拟页号。 */
            long pageNumber,
            /** 自上次 Clock 扫描后是否有访问。 */
            boolean referenced,
            /** 是否写入过尚未写回的数据。 */
            boolean dirty,
            /** 最后一次读写的指令下标，从 0 开始。 */
            int lastAccessTime
    ) {
        /** 从已占用页框复制映射和标志位。 */
        public static Frame from(MemoryFrame frame) {
            var page = frame.getPage();
            return new Frame(frame.getNumber(), page.getPageNumber(), page.isReferenced(),
                    page.isDirty(), page.getLastAccessTime());
        }
    }
}
