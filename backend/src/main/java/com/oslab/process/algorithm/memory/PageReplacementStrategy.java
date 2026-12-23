package com.oslab.process.algorithm.memory;

import com.oslab.process.entity.MemoryFrame;
import com.oslab.process.entity.PhysicalMemory;
import com.oslab.process.entity.Process;
import java.util.List;

/** 每轮实验独享一个策略实例。仅在缺页且所有页框均被占用时选择淘汰目标。 */
public interface PageReplacementStrategy {
    /** 仅当下一条指令需要调页且没有空闲页框时执行置换，避免命中时改变 Clock 访问位。 */
    default Integer victimFor(Process process, PhysicalMemory memory) {
        Long address = process.nextInstruction().getVirtualAddress();
        if (address == null) return null;
        var page = process.getPageTable().lookup(address / memory.getPageSize());
        if (page != null && page.isPresent()) return null;
        var frames = memory.getFrames();
        return frames.stream().anyMatch(MemoryFrame::isFree) ? null : selectVictim(frames);
    }

    /** 从按编号排列的已占用页框中选出一个，返回其编号。 */
    int selectVictim(List<MemoryFrame> frames);

    /** 装入新页后更新策略状态，命中时不调用。 */
    default void onLoad(int frame, int frameCount) {}

    /** Clock 下次扫描的起点，其他算法没有指针。 */
    default Integer hand() {
        return null;
    }
}
