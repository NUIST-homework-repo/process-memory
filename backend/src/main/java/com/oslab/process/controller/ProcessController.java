package com.oslab.process.controller;

import com.oslab.process.dto.CreateProcess;
import com.oslab.process.dto.ProcessConfig;
import com.oslab.process.dto.SimulationView;
import com.oslab.process.service.ProcessService;
import com.oslab.process.tools.ProcessConfigReader;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/processes")
public class ProcessController {
    private final ProcessService service;
    private final ProcessConfigReader configReader;

    public ProcessController(ProcessService service, ProcessConfigReader configReader) {
        this.configReader = configReader;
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

    @GetMapping("/config")
    public ResponseEntity<ProcessConfig> exportConfig() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=processes.json")
                .body(service.exportConfig());
    }

    @PostMapping(value = "/config/preview", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ProcessConfig previewConfig(@RequestBody byte[] content) {
        return configReader.read(content);
    }

    @PutMapping(value = "/config", consumes = MediaType.APPLICATION_JSON_VALUE)
    public SimulationView importConfig(@RequestBody byte[] content) {
        return service.importConfig(configReader.read(content));
    }

    @PostMapping("/step")
    public SimulationView step() {
        return service.step();
    }

    @PostMapping("/back")
    public SimulationView stepBack() {
        return service.stepBack();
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
