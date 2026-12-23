package com.oslab.process.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

/** 单进程分页实验的公共参数，各置换算法按相同顺序执行读写。 */
public record MemoryRequest(
        /** 进程的虚拟地址空间大小，单位为 MB。 */
        @NotNull @Min(1) @Max(65536) Integer memoryMb,

        /** 虚拟页与物理页框的大小，单位为字节。 */
        @NotNull @Min(1) @Max(65536) Integer pageSize,

        /** 物理内存可用的页框总数。 */
        @NotNull @Min(1) @Max(32) Integer frameCount,

        /** 按输入顺序执行的访存指令。 */
        @NotEmpty(message = "请至少输入一条访存指令") @Size(max = 512, message = "最多支持 512 条指令")
        List<@NotNull(message = "指令不能为空") @Valid Access> instructions
) {
    /** 一次读或写请求。 */
    public record Access(
            /** 操作类型，READ 为读，WRITE 为写。 */
            @NotNull @Pattern(regexp = "READ|WRITE", message = "操作必须是 READ 或 WRITE") String type,

            /** 从零开始的虚拟字节地址，不能超出当前进程的地址空间。 */
            @NotNull @Min(value = 0, message = "虚拟地址不能为负数") Long virtualAddress
    ) {}
}
