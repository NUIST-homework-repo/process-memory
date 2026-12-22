package com.oslab.process.enums;

/** 模拟指令的操作类型。 */
public enum InstructionType {
    /** 只占用 CPU。 */
    COMPUTE,
    /** 从虚拟地址读取数据。 */
    READ,
    /** 向虚拟地址写入数据。 */
    WRITE
}
