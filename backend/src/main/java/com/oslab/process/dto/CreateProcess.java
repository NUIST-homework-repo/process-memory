package com.oslab.process.dto;

import jakarta.validation.constraints.*;

public record CreateProcess(
        @NotBlank(message = "请填写进程名称") @Size(max = 24, message = "名称最多 24 个字符") String name,
        @Min(value = 1, message = "优先级最小为 1") @Max(value = 10, message = "优先级最大为 10") int priority,
        @Min(value = 1, message = "所需时间至少为 1 tick") @Max(value = 9999, message = "所需时间最多为 9999 ticks") int totalTime,
        @Min(value = 1, message = "内存至少为 1 MB") @Max(value = 65536, message = "内存最大为 65536 MB") int memoryMb) {
}
