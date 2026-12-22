package com.oslab.process.controller;

import com.oslab.process.dto.CreateProcess;
import com.oslab.process.dto.SimulationView;
import com.oslab.process.service.ProcessService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/processes")
public class ProcessController {
    private final ProcessService service;

    public ProcessController(ProcessService service) {
        this.service = service;
    }

    @GetMapping
    public SimulationView snapshot() {
        return service.snapshot();
    }

    @PostMapping
    public SimulationView create(@Valid @RequestBody CreateProcess request) {
        return service.create(request);
    }

    @PostMapping("/step")
    public SimulationView step() {
        return service.step();
    }

    @PostMapping("/{pid}/block")
    public SimulationView block(@PathVariable int pid) {
        return service.block(pid);
    }

    @PostMapping("/{pid}/wake")
    public SimulationView wake(@PathVariable int pid) {
        return service.wake(pid);
    }

    @PostMapping("/{pid}/terminate")
    public SimulationView terminate(@PathVariable int pid) {
        return service.terminate(pid);
    }

    @DeleteMapping("/{pid}")
    public SimulationView remove(@PathVariable int pid) {
        return service.remove(pid);
    }

    @DeleteMapping
    public SimulationView clear() {
        return service.clear();
    }

    @PostMapping("/reset")
    public SimulationView reset() {
        return service.reset();
    }

    @PostMapping("/demo")
    public SimulationView demo() {
        return service.demo();
    }
}
