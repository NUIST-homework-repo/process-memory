package com.oslab.process.entity;

import com.oslab.process.enums.InstructionType;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;

/** 同一次模拟中所有进程共享的物理内存，置换目标由外部策略选择。 */
public class PhysicalMemory {
    /** 页与页框的统一大小，单位为字节。 */
    private final int pageSize;

    /** 按页框号索引的物理内存。 */
    private final List<MemoryFrame> frames;

    /** 使用指定页大小和页框数创建空闲物理内存。 */
    public PhysicalMemory(int pageSize, int frameCount) {
        if (pageSize <= 0 || frameCount <= 0) {
            throw new IllegalArgumentException("页大小和页框数量必须为正数");
        }
        this.pageSize = pageSize;
        frames = IntStream.range(0, frameCount).mapToObj(MemoryFrame::new).toList();
    }

    /** 获取页面大小。 */
    public int getPageSize() {
        return pageSize;
    }

    /** 获取当前全部页框，供置换策略和界面查询。 */
    public List<MemoryFrame> getFrames() {
        return frames;
    }

    /** 执行地址转换和访存，缺页时优先分配空闲页框，内存已满时使用策略指定的页框。 */
    public MemoryAccess access(PageTable table, Instruction instruction, int clock, Integer victimFrame) {
        if (instruction.getType() == InstructionType.COMPUTE) {
            throw new IllegalArgumentException("计算指令无需访存");
        }
        long address = instruction.getVirtualAddress();
        table.checkAddress(address);
        long pageNumber = address / pageSize;
        var entry = table.lookup(pageNumber);
        boolean fault = entry == null || !entry.isPresent();
        MemoryFrame frame;
        if (fault) {
            frame = frames.stream().filter(MemoryFrame::isFree).findFirst().orElseGet(() -> {
                if (victimFrame == null || victimFrame < 0 || victimFrame >= frames.size()) {
                    throw new IllegalStateException("内存已满，请由置换策略指定有效的页框");
                }
                return frames.get(victimFrame);
            });
            entry = table.entryFor(pageNumber);
        } else {
            frame = frames.get(entry.getFrameNumber());
            if (frame.getPage() != entry) {
                throw new IllegalStateException("页表与当前物理内存不匹配");
            }
        }
        var access = new MemoryAccess(clock, instruction, entry, frame, pageSize, fault);
        frame.access(entry, clock, instruction.getType() == InstructionType.WRITE);
        return access;
    }

    /** 进程退出时仅回收其驻留页，按编号返回释放的页框。 */
    public List<Integer> release(PageTable table) {
        var released = new ArrayList<Integer>();
        for (MemoryFrame frame : frames) {
            var page = frame.getPage();
            if (page != null && table.lookup(page.getPageNumber()) == page) {
                released.add(frame.getNumber());
                frame.release();
            }
        }
        return List.copyOf(released);
    }
}
