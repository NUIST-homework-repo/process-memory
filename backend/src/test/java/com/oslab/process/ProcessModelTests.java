package com.oslab.process;

import com.oslab.process.algorithm.scheduling.RoundRobinStrategy;
import com.oslab.process.dto.CreateProcess;
import com.oslab.process.entity.ExecutionSlice;
import com.oslab.process.entity.Instruction;
import com.oslab.process.entity.IntegratedSimulation;
import com.oslab.process.entity.MemoryFrame;
import com.oslab.process.entity.PhysicalMemory;
import com.oslab.process.entity.Process;
import com.oslab.process.entity.ProcessControlBlock;
import com.oslab.process.entity.SimulationConfig;
import com.oslab.process.enums.PageReplacementAlgorithm;
import com.oslab.process.enums.SchedulingAlgorithm;
import com.oslab.process.service.impl.ProcessServiceImpl;
import org.junit.jupiter.api.Test;

import java.util.List;

import static com.oslab.process.enums.InstructionType.*;
import static com.oslab.process.enums.ProcessState.*;
import static org.assertj.core.api.Assertions.*;

class ProcessModelTests {
    private static final SimulationConfig CONFIG = new SimulationConfig(
            SchedulingAlgorithm.RR, PageReplacementAlgorithm.LRU, 3, 4096, 1);

    private Process program(int pid, Instruction... instructions) {
        return new Process(new ProcessControlBlock(pid, "进程" + pid, 1, instructions.length, 1, 0, null),
                List.of(instructions));
    }

    @Test
    void creationDuringRunTracksArrivalAndElapsedTimeWithoutMutatingOldViews() {
        var service = new ProcessServiceImpl(new RoundRobinStrategy());
        service.clear();
        service.create(new CreateProcess("A", 1, 3, 16));
        service.step();
        var initial = service.create(new CreateProcess("B", 2, 1, 16));
        assertThat(initial.processes().get(1).getArrivalTime()).isOne();
        assertThat(initial.processes().get(1).getFinishTime()).isNull();
        service.step();
        service.step();
        var finished = service.step().processes().get(1);
        assertThat(finished.getFinishTime()).isEqualTo(4);
        assertThat(finished.getTurnaroundTime()).isEqualTo(3);
        assertThat(finished.getWeightedTurnaroundTime()).isEqualTo(3.0);
        assertThat(finished.getProgramCounter()).isOne();
        assertThat(initial.processes().get(1).getProgramCounter()).isZero();
        var reset = service.reset().processes().get(1);
        assertThat(reset.getArrivalTime()).isZero();
        assertThat(reset.getFinishTime()).isNull();
        assertThat(reset.getProgramCounter()).isZero();
    }

    @Test
    void instructionsValidateAddressSpaceAndOnlyAdvanceOnSuccess() {
        var pcb = new ProcessControlBlock(1, "A", 1, 1, 1, 0, null);
        assertThatThrownBy(() -> new Process(pcb, List.of())).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new Process(pcb, List.of(new Instruction(READ, 1L << 20))))
                .isInstanceOf(IllegalArgumentException.class);
        var process = new Process(pcb, List.of(new Instruction(WRITE, (1L << 20) - 1)));
        process.changeState(RUNNING);
        assertThatThrownBy(() -> process.executeTick(0)).isInstanceOf(IllegalStateException.class);
        assertThat(process.getPcb().getProgramCounter()).isZero();
        var access = process.executeTick(0, new PhysicalMemory(4096, 2), null);
        assertThat(access.getPageNumber()).isEqualTo(255);
        assertThat(access.getOffset()).isEqualTo(4095);
        assertThat(process.nextInstruction()).isNull();
        assertThatThrownBy(() -> process.changeState(READY)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void frameMappingKeepsIdenticalVirtualAddressesSeparateAndReclaimsOnlyOwner() {
        var memory = new PhysicalMemory(4096, 2);
        var a = program(1, Instruction.COMPUTE).getPageTable();
        var b = program(2, Instruction.COMPUTE).getPageTable();
        var read = new Instruction(READ, 4101L);
        assertThat(memory.access(a, read, 0, null).getPhysicalAddress()).isEqualTo(5);
        assertThat(memory.access(b, read, 1, null).getPhysicalAddress()).isEqualTo(4101);
        assertThat(a.lookup(1).getFrameNumber()).isZero();
        assertThat(b.lookup(1).getFrameNumber()).isOne();
        b.lookup(1).clearReference();
        assertThat(b.lookup(1).isReferenced()).isFalse();
        memory.release(a);
        assertThat(a.lookup(1).isPresent()).isFalse();
        assertThat(memory.getFrames().get(0).isFree()).isTrue();
        assertThat(memory.access(b, read, 2, null).isPageFault()).isFalse();
        assertThat(b.lookup(1).isReferenced()).isTrue();
        assertThat(b.lookup(1).getLastAccessTime()).isEqualTo(2);
    }

    @Test
    void integratedRunRetainsEvictionHistoryAndStatisticsAcrossContextSwitches() {
        var a = program(1, new Instruction(WRITE, 8L), new Instruction(READ, 9L), new Instruction(READ, 8L));
        var b = program(2, new Instruction(READ, 8L));
        var simulation = new IntegratedSimulation(CONFIG, List.of(a, b));
        assertThat(simulation.getMetrics().getAverageTurnaroundTime()).isNull();
        assertThat(simulation.getMetrics().getFaultRate()).isZero();
        simulation.executeTick(1, null);
        simulation.executeTick(1, null);
        assertThatThrownBy(() -> simulation.executeTick(2, null)).isInstanceOf(IllegalStateException.class);
        assertThat(simulation.getClock()).isEqualTo(2);
        assertThat(simulation.getProcesses()).extracting(ProcessControlBlock::getState).containsExactly(RUNNING, READY);
        assertThat(simulation.getAccesses()).hasSize(2);
        simulation.executeTick(2, 0);
        var eviction = simulation.getAccesses().get(2);
        assertThat(eviction.isWriteBack()).isTrue();
        assertThat(eviction.getEvictedPid()).isOne();
        assertThat(eviction.getEvictedPage()).isZero();
        assertThat(simulation.getProcess(1).getPageTable().lookup(0).isPresent()).isFalse();
        simulation.executeTick(1, null);
        assertThat(simulation.getMemory().getFrames()).allMatch(MemoryFrame::isFree);
        assertThat(simulation.getTimeline()).extracting(ExecutionSlice::getPid).containsExactly(1, 2, 1);
        assertThat(simulation.getTimeline().get(0).getEndTime()).isEqualTo(2);
        var metrics = simulation.getMetrics();
        assertThat(metrics.getCompletedCount()).isEqualTo(2);
        assertThat(metrics.getAverageTurnaroundTime()).isEqualTo(3.5);
        assertThat(metrics.getAverageWeightedTurnaroundTime()).isCloseTo((4.0 / 3 + 3) / 2, within(1e-9));
        assertThat(metrics.getAccessCount()).isEqualTo(4);
        assertThat(metrics.getFaultCount()).isEqualTo(3);
        assertThat(metrics.getFaultRate()).isEqualTo(0.75);
        assertThat(a.getPcb().getRunTime()).isZero();
        assertThat(a.getPageTable().getEntries()).isEmpty();
    }

    @Test
    void realTimeInputsRespectArrivalDeadlineAndIdleIntervals() {
        var settings = new SimulationConfig(SchedulingAlgorithm.LLF, PageReplacementAlgorithm.CLOCK, 1, 4096, 2);
        assertThatThrownBy(() -> new IntegratedSimulation(settings, List.of(program(1, Instruction.COMPUTE))))
                .isInstanceOf(IllegalArgumentException.class);
        var process = new Process(new ProcessControlBlock(1, "实时任务", 1, 2, 16, 3, 6));
        var simulation = new IntegratedSimulation(settings, List.of(process));
        assertThatThrownBy(() -> simulation.executeTick(1, null)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> simulation.idleUntil(4)).isInstanceOf(IllegalStateException.class);
        simulation.idleUntil(3);
        assertThat(simulation.getTimeline().get(0).getPid()).isNull();
        simulation.executeTick(1, null);
        assertThat(simulation.getProcesses().get(0).laxityAt(4)).isOne();
        simulation.executeTick(1, null);
        assertThat(simulation.getProcesses().get(0).getFinishTime()).isEqualTo(5);
        assertThat(simulation.getMetrics().getAverageTurnaroundTime()).isEqualTo(2.0);
        assertThat(simulation.getAccesses()).isEmpty();
    }
}
