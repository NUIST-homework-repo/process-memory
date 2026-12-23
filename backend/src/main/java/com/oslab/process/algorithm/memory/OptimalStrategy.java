package com.oslab.process.algorithm.memory;

import com.oslab.process.entity.MemoryFrame;
import com.oslab.process.entity.PageTableEntry;
import java.util.List;
import java.util.function.ToIntFunction;

/** OPT 淘汰下次使用最晚的页。调用方根据未来的访问顺序提供位置，永不使用记为最大整数。 */
public class OptimalStrategy implements PageReplacementStrategy {
    private final ToIntFunction<PageTableEntry> nextUse;

    public OptimalStrategy(ToIntFunction<PageTableEntry> nextUse) {
        this.nextUse = nextUse;
    }

    @Override
    public int selectVictim(List<MemoryFrame> frames) {
        int farthest = -1;
        int victim = 0;
        for (var frame : frames) {
            int next = nextUse.applyAsInt(frame.getPage());
            if (next > farthest) {
                farthest = next;
                victim = frame.getNumber();
            }
            if (next == Integer.MAX_VALUE) break;
        }
        return victim;
    }
}
