package com.oslab.process.algorithm.memory;

import com.oslab.process.entity.MemoryFrame;
import java.util.Comparator;
import java.util.List;

/** LRU 淘汰上次访问时间最早的驻留页。 */
public class LruStrategy implements PageReplacementStrategy {
    @Override
    public int selectVictim(List<MemoryFrame> frames) {
        return frames.stream().min(Comparator.comparingInt(frame -> frame.getPage().getLastAccessTime()))
                .orElseThrow().getNumber();
    }
}
