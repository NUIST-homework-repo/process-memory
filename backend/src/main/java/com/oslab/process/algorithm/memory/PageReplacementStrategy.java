package com.oslab.process.algorithm.memory;

import com.oslab.process.entity.MemoryFrame;
import java.util.List;

/** 每轮实验独享一个策略实例。仅在缺页且所有页框均被占用时选择淘汰目标。 */
public interface PageReplacementStrategy {
    /** 从按编号排列的已占用页框中选出一个，返回其编号。 */
    int selectVictim(List<MemoryFrame> frames);

    /** 装入新页后更新策略状态，命中时不调用。 */
    default void onLoad(int frame, int frameCount) {}

    /** Clock 下次扫描的起点，其他算法没有指针。 */
    default Integer hand() {
        return null;
    }
}
