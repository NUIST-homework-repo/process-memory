package com.oslab.process.enums;

/** 发生缺页且没有空闲页框时使用的页面置换算法。 */
public enum PageReplacementAlgorithm {
    /** 最佳置换。 */
    OPT,
    /** 最近最久未使用置换。 */
    LRU,
    /** 时钟置换。 */
    CLOCK
}
