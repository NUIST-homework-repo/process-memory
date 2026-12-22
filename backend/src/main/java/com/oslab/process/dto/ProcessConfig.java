package com.oslab.process.dto;

import java.util.List;

/** 只保存按创建顺序排列的进程输入，运行状态由模拟服务重新生成。 */
public record ProcessConfig(List<CreateProcess> processes) {
    public static final int MAX_PROCESSES = 100;
}
