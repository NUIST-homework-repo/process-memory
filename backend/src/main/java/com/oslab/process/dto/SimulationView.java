package com.oslab.process.dto;

import com.oslab.process.entity.ProcessControlBlock;
import java.util.List;

public record SimulationView(int clock, int quantum, int sliceUsed, List<ProcessControlBlock> processes,
                             List<Integer> ready, List<Event> events) {
    public record Event(int clock, String message) {}
}
