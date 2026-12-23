package com.oslab.process.dto;

import com.oslab.process.enums.InstructionType;
import com.oslab.process.enums.PageReplacementAlgorithm;
import com.oslab.process.enums.SchedulingAlgorithm;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

/** 一次集成模拟的算法、共享内存参数及全部进程的初始程序。 */
public record IntegratedRequest(
        /** 单核 CPU 的调度方式。 */
        @NotNull(message = "请选择调度算法") SchedulingAlgorithm scheduling,
        /** 共享页框满时的全局页面置换方式。 */
        @NotNull(message = "请选择页面置换算法") PageReplacementAlgorithm replacement,
        /** RR 的时间片长度，单位为 tick。 */
        @NotNull @Min(1) @Max(9999) Integer quantum,
        /** 所有进程使用相同的页大小，单位为字节。 */
        @NotNull @Min(1) @Max(65536) Integer pageSize,
        /** 物理内存中的共享页框总数。 */
        @NotNull @Min(1) @Max(32) Integer frameCount,
        /** 按列表顺序分配 PID，全部进程合计最多 512 条指令。 */
        @NotEmpty @Size(max = 100) List<@NotNull @Valid Job> processes
) {
    /** 一个进程的输入，所需 CPU 时间由指令数量决定。 */
    public record Job(
            /** 进程的显示名称。 */
            @NotBlank @Size(max = 24) String name,
            /** 进入就绪队列的时刻。 */
            @NotNull @Min(0) @Max(999999) Integer arrivalTime,
            /** 虚拟地址空间大小，单位为 MB。 */
            @NotNull @Min(1) @Max(65536) Integer memoryMb,
            /** 绝对截止时刻，EDF 和 LLF 必填。 */
            @Max(1999999) Integer deadline,
            /** 本进程按程序计数器顺序执行的指令。 */
            @NotEmpty @Size(max = 512) List<@NotNull @Valid Operation> instructions
    ) {}

    /** 一条耗时一个 tick 的指令。 */
    public record Operation(
            /** 计算、读或写。 */
            @NotNull InstructionType type,
            /** 进程内的虚拟字节地址，计算指令不携带地址。 */
            @Min(0) Long virtualAddress
    ) {}
}
