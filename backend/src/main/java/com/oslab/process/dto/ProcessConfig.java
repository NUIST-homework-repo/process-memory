package com.oslab.process.dto;

import java.util.List;

/**
 * 进程配置文件的根对象，供 JSON 导出、导入预览和确认导入共用。
 * 文件只保存初始参数，导入后模拟时钟和各进程的运行进度归零。
 */
public record ProcessConfig(
        /** 按创建顺序导出的进程列表，导入时按列表顺序从 1 开始重新分配 PID。 */
        List<CreateProcess> processes
) {
    /** 每个会话可保留的进程数量上限，单个创建和批量导入共用此限制。 */
    public static final int MAX_PROCESSES = 100;
}
