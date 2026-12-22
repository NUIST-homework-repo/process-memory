package com.oslab.process.controller;

import com.oslab.process.dto.ScheduleRequest;
import com.oslab.process.dto.ScheduleResult;
import com.oslab.process.service.SchedulingService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/scheduling")
public class SchedulingController {
    private final SchedulingService service;

    public SchedulingController(SchedulingService service) {
        this.service = service;
    }

    @PostMapping("/compare")
    public List<ScheduleResult> compare(@Valid @RequestBody ScheduleRequest request) {
        return service.compare(request);
    }
}
