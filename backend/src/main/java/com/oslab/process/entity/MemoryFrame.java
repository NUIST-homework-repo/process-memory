package com.oslab.process.entity;

/** 物理内存中的一个页框，关联驻留页的页表项。 */
public class MemoryFrame {
    /** 从零开始的物理页框编号。 */
    private final int number;

    /** 物理页框当前承载的页面，空闲时为 null。 */
    private PageTableEntry page;

    /** 创建空闲页框。 */
    MemoryFrame(int number) {
        this.number = number;
    }

    /** 获取物理页框编号。 */
    public int getNumber() {
        return number;
    }

    /** 获取驻留页的信息。 */
    public PageTableEntry getPage() {
        return page;
    }

    /** 判断页框是否可直接分配。 */
    public boolean isFree() {
        return page == null;
    }

    /** 访问页框，页面变化时同步撤销原有映射。 */
    void access(PageTableEntry entry, int clock, boolean write) {
        if (entry != page) {
            release();
            page = entry;
        }
        entry.touch(number, clock, write);
    }

    /** 回收页框，同时使原页表项失效。 */
    void release() {
        if (page != null) {
            page.evict();
            page = null;
        }
    }
}
