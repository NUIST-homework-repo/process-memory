package com.oslab.process.entity;

/** 一次访存的不可变记录，保留地址转换、缺页和换出页面的信息。 */
public class MemoryAccess {
    /** 指令开始执行的时刻。 */
    private final int clock;

    /** 发起访问的进程编号。 */
    private final int pid;

    /** 发起本次读写的指令，包含原始虚拟地址。 */
    private final Instruction instruction;

    /** 虚拟地址对应的页号。 */
    private final long pageNumber;

    /** 虚拟地址在页内的字节偏移。 */
    private final int offset;

    /** 本次最终使用的物理页框。 */
    private final int frameNumber;

    /** 地址变换后的物理字节地址。 */
    private final long physicalAddress;

    /** 本次访问是否触发缺页。 */
    private final boolean pageFault;

    /** 被换出页的所属进程，没有置换时为 null。 */
    private final Integer evictedPid;

    /** 被换出的虚拟页号，没有置换时为 null。 */
    private final Long evictedPage;

    /** 换出的页面是否需要写回。 */
    private final boolean writeBack;

    /** 在修改页表前保存原页框内容，避免后续置换改变历史记录。 */
    MemoryAccess(int clock, Instruction instruction, PageTableEntry entry, MemoryFrame frame,
                 int pageSize, boolean pageFault) {
        this.clock = clock;
        this.pid = entry.getPid();
        this.instruction = instruction;
        this.pageNumber = entry.getPageNumber();
        this.offset = (int) (instruction.getVirtualAddress() % pageSize);
        this.frameNumber = frame.getNumber();
        this.physicalAddress = (long) frameNumber * pageSize + offset;
        this.pageFault = pageFault;
        var victim = pageFault ? frame.getPage() : null;
        this.evictedPid = victim == null ? null : victim.getPid();
        this.evictedPage = victim == null ? null : victim.getPageNumber();
        this.writeBack = victim != null && victim.isDirty();
    }

    /** 获取指令开始执行的时刻。 */
    public int getClock() {
        return clock;
    }

    /** 获取发起访问的进程编号。 */
    public int getPid() {
        return pid;
    }

    /** 获取发起本次读写的指令。 */
    public Instruction getInstruction() {
        return instruction;
    }

    /** 获取虚拟地址对应的页号。 */
    public long getPageNumber() {
        return pageNumber;
    }

    /** 获取虚拟地址在页内的字节偏移。 */
    public int getOffset() {
        return offset;
    }

    /** 获取本次最终使用的物理页框。 */
    public int getFrameNumber() {
        return frameNumber;
    }

    /** 获取地址变换后的物理字节地址。 */
    public long getPhysicalAddress() {
        return physicalAddress;
    }

    /** 判断本次访问是否触发缺页。 */
    public boolean isPageFault() {
        return pageFault;
    }

    /** 获取被换出页的所属进程。 */
    public Integer getEvictedPid() {
        return evictedPid;
    }

    /** 获取被换出的虚拟页号。 */
    public Long getEvictedPage() {
        return evictedPage;
    }

    /** 判断换出的页面是否需要写回。 */
    public boolean isWriteBack() {
        return writeBack;
    }
}
