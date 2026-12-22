package com.oslab.process.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

/** 一次算法对比的共同输入，列表顺序决定 PID 和同时到达时的先后顺序。 */
public record ScheduleRequest(
        /** RR 每次分派最多可执行的 CPU 周期数。 */
        @NotNull(message = "请设置时间片") @Min(value = 1, message = "时间片至少为 1")
        @Max(value = 9999, message = "时间片最多为 9999")
        Integer quantum,

        /** 参与对比的全部进程。 */
        @NotEmpty(message = "至少需要一个进程") @Size(max = 100, message = "最多支持 100 个进程")
        List<@NotNull(message = "进程不能为空") @Valid Job> processes
) {
    /** 调度实验中一个进程的初始信息。 */
    public record Job(
            /** 进程的显示名称。 */
            @NotBlank(message = "请填写进程名称") @Size(max = 24, message = "名称最多 24 个字符")
            String name,

            /** 到达就绪队列的绝对时刻。 */
            @NotNull(message = "请设置到达时刻") @Min(value = 0, message = "到达时刻不能为负数")
            @Max(value = 999999, message = "到达时刻过大")
            Integer arrivalTime,

            /** 所需 CPU 时间，单位为 tick。 */
            @NotNull(message = "请设置所需时间") @Min(value = 1, message = "所需时间至少为 1")
            @Max(value = 9999, message = "所需时间最多为 9999")
            Integer totalTime,

            /** 绝对截止时刻，允许设置无法按期完成的任务以观察超期情况。 */
            @NotNull(message = "请设置截止时刻") @Max(value = 1999999, message = "截止时刻过大")
            Integer deadline
    ) {}
}
