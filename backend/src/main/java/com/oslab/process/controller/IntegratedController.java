package com.oslab.process.controller;

import com.oslab.process.dto.IntegratedRequest;
import com.oslab.process.dto.IntegratedResult;
import com.oslab.process.service.IntegratedService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/integrated")
public class IntegratedController {
    private final IntegratedService service;

    public IntegratedController(IntegratedService service) {
        this.service = service;
    }

    @PostMapping("/run")
    public IntegratedResult run(@Valid @RequestBody IntegratedRequest request) {
        return service.run(request);
    }
}
