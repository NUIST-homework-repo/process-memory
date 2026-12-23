package com.oslab.process.controller;

import com.oslab.process.dto.MemoryRequest;
import com.oslab.process.dto.MemoryResult;
import com.oslab.process.service.MemoryService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/memory")
public class MemoryController {
    private final MemoryService service;

    public MemoryController(MemoryService service) {
        this.service = service;
    }

    @PostMapping("/compare")
    public List<MemoryResult> compare(@Valid @RequestBody MemoryRequest request) {
        return service.compare(request);
    }
}
