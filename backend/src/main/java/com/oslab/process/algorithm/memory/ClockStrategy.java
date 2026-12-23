package com.oslab.process.algorithm.memory;

import com.oslab.process.entity.MemoryFrame;
import java.util.List;

/** 基本 Clock。扫描时将访问位为 1 的页清零并跳过，淘汰遇到的第一个访问位为 0 的页。 */
public class ClockStrategy implements PageReplacementStrategy {
    private int hand;

    @Override
    public int selectVictim(List<MemoryFrame> frames) {
        while (frames.get(hand).getPage().isReferenced()) {
            frames.get(hand).getPage().clearReference();
            hand = (hand + 1) % frames.size();
        }
        return hand;
    }

    @Override
    public void onLoad(int frame, int frameCount) {
        hand = (frame + 1) % frameCount;
    }

    @Override
    public Integer hand() {
        return hand;
    }
}
