package com.oslab.process.entity;

/** 单个虚拟页的映射以及页面置换需要的状态。 */
public class PageTableEntry {
    /** 虚拟页所属进程。 */
    private final int pid;

    /** 进程地址空间中的虚拟页号。 */
    private final long pageNumber;

    /** 所在物理页框编号，未驻留时为 null。 */
    private Integer frameNumber;

    /** 自上次扫描以来是否被访问，供 Clock 策略使用。 */
    private boolean referenced;

    /** 页面调入后是否有过写入，换出脏页时需要写回。 */
    private boolean dirty;

    /** 最近一次访存的模拟时刻，供 LRU 策略比较。 */
    private int lastAccessTime;

    /** 将虚拟页与所属进程关联。 */
    PageTableEntry(int pid, long pageNumber) {
        this.pid = pid;
        this.pageNumber = pageNumber;
    }

    /** 获取所属进程编号。 */
    public int getPid() {
        return pid;
    }

    /** 获取虚拟页号。 */
    public long getPageNumber() {
        return pageNumber;
    }

    /** 获取当前映射的物理页框编号。 */
    public Integer getFrameNumber() {
        return frameNumber;
    }

    /** 判断此页是否驻留在物理内存中。 */
    public boolean isPresent() {
        return frameNumber != null;
    }

    /** 获取访问位。 */
    public boolean isReferenced() {
        return referenced;
    }

    /** 清除访问位，允许 Clock 策略给页面第二次机会。 */
    public void clearReference() {
        referenced = false;
    }

    /** 获取修改位。 */
    public boolean isDirty() {
        return dirty;
    }

    /** 获取最近访问时刻。 */
    public int getLastAccessTime() {
        return lastAccessTime;
    }

    /** 在调入、命中时更新映射和访问记录，读操作保留已有修改位。 */
    void touch(int frame, int clock, boolean write) {
        frameNumber = frame;
        referenced = true;
        dirty |= write;
        lastAccessTime = clock;
    }

    /** 撤销页框映射，清除驻留期间的访问位和修改位。 */
    void evict() {
        frameNumber = null;
        referenced = false;
        dirty = false;
    }
}
