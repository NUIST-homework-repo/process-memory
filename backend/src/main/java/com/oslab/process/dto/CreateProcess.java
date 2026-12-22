package com.oslab.process.dto;

import jakarta.validation.constraints.*;

/**
 * 创建单个进程时提交的初始参数，也是 JSON 配置文件中每个进程的格式。
 * 模拟服务根据这些参数创建 PCB，分配 PID 并初始化状态和运行时间。
 */
public record CreateProcess(
        /** 进程显示名称，不能为空或纯空白，最多 24 个字符。 */
        @NotBlank(message = "请填写进程名称")
        @Size(max = 24, message = "名称最多 24 个字符")
        String name,

        /** 进程优先级，取值为 1 至 10，数值越小优先级越高。 */
        @Min(value = 1, message = "优先级最小为 1")
        @Max(value = 10, message = "优先级最大为 10")
        int priority,

        /** 进程完成所需的 CPU 总时间，单位为 tick。 */
        @Min(value = 1, message = "所需时间至少为 1 tick")
        @Max(value = 9999, message = "所需时间最多为 9999 ticks")
        int totalTime,

        /** 进程申请的内存大小，单位为 MB。 */
        @Min(value = 1, message = "内存至少为 1 MB")
        @Max(value = 65536, message = "内存最大为 65536 MB")
        int memoryMb
) {
}
