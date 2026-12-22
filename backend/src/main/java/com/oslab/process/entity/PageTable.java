package com.oslab.process.entity;

import java.util.HashMap;
import java.util.Map;

/** 每个进程独享一张稀疏页表，只为访问过的虚拟页创建页表项。 */
public class PageTable {
    /** 页表所属进程的编号。 */
    private final int pid;

    /** 进程虚拟地址空间的字节数，模拟器按 1 MB 等于 2 的 20 次方字节换算。 */
    private final long sizeBytes;

    /** 以虚拟页号索引的页表项，尚未访问过的页默认不在内存中。 */
    private final Map<Long, PageTableEntry> entries = new HashMap<>();

    /** 建立空页表，不预分配物理页框。 */
    PageTable(int pid, int memoryMb) {
        this.pid = pid;
        this.sizeBytes = (long) memoryMb << 20;
    }

    /** 获取页表所属的进程编号。 */
    public int getPid() {
        return pid;
    }

    /** 获取进程可寻址的字节数。 */
    public long getSizeBytes() {
        return sizeBytes;
    }

    /** 获取当前已建立的页表项，调用方不能修改映射。 */
    public Map<Long, PageTableEntry> getEntries() {
        return Map.copyOf(entries);
    }

    /** 检查虚拟地址是否位于该进程的地址空间内。 */
    void checkAddress(long address) {
        if (address < 0 || address >= sizeBytes) {
            throw new IllegalArgumentException("虚拟地址超出进程地址空间");
        }
    }

    /** 根据页号查询页表，未访问过时返回 null。 */
    public PageTableEntry lookup(long pageNumber) {
        return entries.get(pageNumber);
    }

    /** 首次调入页面时创建对应页表项，再次调入时复用原条目。 */
    PageTableEntry entryFor(long pageNumber) {
        return entries.computeIfAbsent(pageNumber, number -> new PageTableEntry(pid, number));
    }
}
