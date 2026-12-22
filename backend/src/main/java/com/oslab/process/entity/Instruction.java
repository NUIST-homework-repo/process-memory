package com.oslab.process.entity;

import com.oslab.process.enums.InstructionType;
import java.util.Objects;

/** 一条模拟指令，成功执行后消耗一个 CPU 周期。 */
public class Instruction {
    /** 计算指令不携带地址，所有进程可共享此不可变实例。 */
    public static final Instruction COMPUTE = new Instruction(InstructionType.COMPUTE, null);

    /** 指令执行的操作。 */
    private final InstructionType type;

    /** 进程地址空间中的字节地址，纯计算指令为 null。 */
    private final Long virtualAddress;

    /** 创建指令，读写操作必须提供非负虚拟地址。 */
    public Instruction(InstructionType type, Long virtualAddress) {
        this.type = Objects.requireNonNull(type);
        if (type == InstructionType.COMPUTE ? virtualAddress != null : virtualAddress == null || virtualAddress < 0) {
            throw new IllegalArgumentException("计算指令无需地址，读写指令需要非负虚拟地址");
        }
        this.virtualAddress = virtualAddress;
    }

    /** 获取操作类型。 */
    public InstructionType getType() {
        return type;
    }

    /** 获取需要读写的虚拟地址。 */
    public Long getVirtualAddress() {
        return virtualAddress;
    }
}
