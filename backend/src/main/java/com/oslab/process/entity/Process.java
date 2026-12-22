package com.oslab.process.entity;

import com.oslab.process.enums.InstructionType;
import com.oslab.process.enums.ProcessState;
import java.util.Collections;
import java.util.List;

/** 模拟进程，持有独立的控制块、指令序列和虚拟地址空间。 */
public class Process {
    /** 当前控制块，状态变化时替换为新的不可变快照。 */
    private ProcessControlBlock pcb;

    /** 按程序计数器顺序执行的指令，每条指令耗时一个 tick。 */
    private final List<Instruction> instructions;

    /** 仅属于本进程的页表，初始时没有驻留页面。 */
    private final PageTable pageTable;

    /** 为只指定 CPU 时间的进程生成等长计算序列，共享同一条计算指令以节省空间。 */
    public Process(ProcessControlBlock pcb) {
        this.pcb = pcb;
        this.instructions = Collections.nCopies(pcb.getTotalTime(), Instruction.COMPUTE);
        this.pageTable = new PageTable(pcb.getPid(), pcb.getMemoryMb());
    }

    /** 使用指定的程序创建进程，检查指令数和访存地址范围。 */
    public Process(ProcessControlBlock pcb, List<Instruction> instructions) {
        this.pcb = pcb;
        this.instructions = List.copyOf(instructions);
        this.pageTable = new PageTable(pcb.getPid(), pcb.getMemoryMb());
        if (instructions.size() != pcb.getTotalTime()) {
            throw new IllegalArgumentException("指令数量必须与所需 CPU 时间一致");
        }
        for (Instruction instruction : this.instructions) {
            if (instruction.getVirtualAddress() != null) {
                pageTable.checkAddress(instruction.getVirtualAddress());
            }
        }
    }

    /** 获取当前控制块快照。 */
    public ProcessControlBlock getPcb() {
        return pcb;
    }

    /** 获取只读指令序列，供执行和未来页面访问分析使用。 */
    public List<Instruction> getInstructions() {
        return instructions;
    }

    /** 获取进程页表。 */
    public PageTable getPageTable() {
        return pageTable;
    }

    /** 读取下一条待执行指令，进程结束时返回 null。 */
    public Instruction nextInstruction() {
        if (pcb.getState() == ProcessState.TERMINATED || pcb.getState() == ProcessState.COMPLETED) {
            return null;
        }
        return instructions.get(pcb.getProgramCounter());
    }

    /** 根据进程生命周期切换状态，阻塞进程须先唤醒才能获得 CPU。 */
    public void changeState(ProcessState next) {
        boolean allowed = switch (pcb.getState()) {
            case READY -> next == ProcessState.RUNNING || next == ProcessState.TERMINATED;
            case RUNNING -> next == ProcessState.READY || next == ProcessState.BLOCKED || next == ProcessState.TERMINATED;
            case BLOCKED -> next == ProcessState.READY || next == ProcessState.TERMINATED;
            case TERMINATED, COMPLETED -> false;
        };
        if (!allowed) {
            throw new IllegalStateException("不允许的进程状态转换");
        }
        pcb = pcb.withState(next);
    }

    /** 进程模拟模块只执行计算指令，无需分配物理内存。 */
    public void executeTick(int clock) {
        executeTick(clock, null, null);
    }

    /** 执行当前指令。访存成功后才推进程序计数器，返回本次访存记录或 null。 */
    public MemoryAccess executeTick(int clock, PhysicalMemory memory, Integer victimFrame) {
        ProcessControlBlock next = pcb.executeTick(clock);
        Instruction instruction = nextInstruction();
        MemoryAccess access = null;
        if (instruction.getType() != InstructionType.COMPUTE) {
            if (memory == null) {
                throw new IllegalStateException("访存指令需要物理内存");
            }
            access = memory.access(pageTable, instruction, clock, victimFrame);
        }
        pcb = next;
        return access;
    }

    /** 使用同一份程序重新创建就绪进程，原页表和运行进度均不沿用。 */
    public Process restart(int arrivalTime) {
        return new Process(pcb.reset(arrivalTime), instructions);
    }
}
