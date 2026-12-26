package com.oslab.process;

import com.oslab.process.algorithm.scheduling.RoundRobinStrategy;
import com.oslab.process.dto.CreateProcess;
import com.oslab.process.dto.SimulationView;
import com.oslab.process.entity.ProcessControlBlock;
import com.oslab.process.service.impl.ProcessServiceImpl;
import com.oslab.process.tools.SimulationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

import static com.oslab.process.enums.ProcessState.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class ProcessTests {
    private static final String API = "/api/processes";
    private final ProcessServiceImpl service = new ProcessServiceImpl(new RoundRobinStrategy());

    @Autowired
    private MockMvc mvc;

    @BeforeEach
    void clear() {
        service.clear();
    }

    private SimulationView add(int ticks) {
        return service.create(new CreateProcess("测试", 1, ticks, 16));
    }

    @Test
    void rotatesAfterThreeTicksAndPreservesSnapshots() {
        add(4);
        var initial = add(1);
        service.step();
        service.step();
        var rotated = service.step();
        assertThat(rotated.ready()).containsExactly(1);
        assertThat(rotated.processes().get(1).getState()).isEqualTo(RUNNING);
        assertThat(initial.processes().get(0).getRunTime()).isZero();
        assertThat(service.step().processes().get(1).getState()).isEqualTo(COMPLETED);
        var end = service.step();
        assertThat(end.clock()).isEqualTo(5);
        assertThat(end.processes()).allMatch(p -> p.getState() == COMPLETED && p.getTotalTime() == p.getRunTime());
        assertThatThrownBy(service::step).isInstanceOf(SimulationException.class);
        assertThat(service.snapshot()).isEqualTo(end);
    }

    @Test
    void completionOnSliceBoundaryDoesNotRequeue() {
        add(3);
        add(4);
        service.step();
        service.step();
        var view = service.step();
        assertThat(view.ready()).isEmpty();
        assertThat(view.processes().get(0).getState()).isEqualTo(COMPLETED);
        assertThat(view.processes().get(1).getState()).isEqualTo(RUNNING);
    }

    @Test
    void blockedProcessesWaitForWakeAndRejoinAtTail() {
        add(5);
        add(5);
        add(5);
        service.step();
        assertThatThrownBy(() -> service.block(2)).isInstanceOf(SimulationException.class);
        service.block(1);
        assertThat(service.wake(1).ready()).containsExactly(3, 1);
        assertThatThrownBy(() -> service.wake(1)).isInstanceOf(SimulationException.class);
        service.block(2);
        service.block(3);
        service.block(1);
        assertThatThrownBy(service::step).isInstanceOf(SimulationException.class);
        assertThat(service.wake(1).processes().get(0).getState()).isEqualTo(RUNNING);
        assertThat(service.step().processes().get(0).getRunTime()).isEqualTo(2);
    }

    @Test
    void terminateRemoveResetAndClearMaintainQueue() {
        add(4);
        add(5);
        add(6);
        service.step();
        service.remove(2);
        var stopped = service.terminate(1);
        assertThat(stopped.ready()).isEmpty();
        assertThat(stopped.processes().get(0).getState()).isEqualTo(TERMINATED);
        assertThat(stopped.processes().get(1).getState()).isEqualTo(RUNNING);
        var reset = service.reset();
        assertThat(reset.ready()).containsExactly(3);
        assertThat(reset.clock()).isZero();
        assertThat(reset.processes()).extracting(ProcessControlBlock::getRunTime).containsExactly(0, 0);
        assertThat(service.remove(1).processes().get(0).getState()).isEqualTo(RUNNING);
        assertThat(service.clear().processes()).isEmpty();
    }

    @Test
    void demoAccountsForEveryTick() {
        var demo = service.demo();
        assertThat(demo.processes().stream().mapToInt(ProcessControlBlock::getRunTime).sum()).isEqualTo(demo.clock());
        assertThat(demo.ready()).containsExactly(2, 4, 5);
        assertThat(demo.processes().get(2).getState()).isEqualTo(BLOCKED);
        service.wake(3);
        for (int i = 15; i < 52; i++) {
            service.step();
        }
        assertThat(service.snapshot().processes()).allMatch(p -> p.getState() == COMPLETED);
    }

    @Test
    void sessionsAreIndependentAndBadInputDoesNotMutateState() throws Exception {
        var session = new MockHttpSession();
        mvc.perform(delete(API).session(session)).andExpect(status().isOk());
        mvc.perform(get(API)).andExpect(jsonPath("$.processes.length()").value(5));
        for (String time : new String[]{"0", "-1", "10000", "1.5"}) {
            mvc.perform(post(API).session(session).contentType(APPLICATION_JSON)
                    .content("""
                        {"name":"新进程","totalTime":%s,"priority":2,"memoryMb":64}
                        """.formatted(time))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").exists());
        }
        mvc.perform(post(API + "/step").session(session)).andExpect(status().isConflict());
        mvc.perform(post(API + "/1/wake").session(session)).andExpect(status().isNotFound());
        mvc.perform(post(API).session(session).contentType(APPLICATION_JSON)
                .content("""
                    {"name":"新进程","totalTime":4,"priority":2,"memoryMb":64}
                    """)).andExpect(status().isOk()).andExpect(jsonPath("$.processes[0].pid").value(1));
        mvc.perform(post(API + "/step").session(session)).andExpect(jsonPath("$.processes[0].runTime").value(1));
    }

    @Test
    void stepBackRestoresPreviousStateAndHistoryBounds() throws Exception {
        assertThat(service.snapshot().canStepBack()).isFalse();
        assertThatThrownBy(service::stepBack).isInstanceOf(SimulationException.class);

        add(4);
        var beforeStep = add(5);
        var afterStep = service.step();
        var afterBlock = service.block(1);
        var afterWake = service.wake(1);
        assertThat(afterWake.canStepBack()).isTrue();
        assertThat(service.stepBack()).isEqualTo(afterBlock);
        assertThat(service.stepBack()).isEqualTo(afterStep);
        assertThat(service.stepBack()).isEqualTo(beforeStep);

        var demo = service.demo();
        assertThat(demo.canStepBack()).isTrue();
        while (service.snapshot().canStepBack()) {
            service.stepBack();
        }
        assertThat(service.snapshot().clock()).isZero();
        assertThat(service.snapshot().canStepBack()).isFalse();
        assertThat(service.snapshot().processes()).hasSize(5);

        service.step();
        assertThat(service.reset().canStepBack()).isFalse();

        var session = new MockHttpSession();
        mvc.perform(get(API).session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.canStepBack").value(true));
        mvc.perform(post(API + "/back").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.clock").value(14));
        mvc.perform(post(API + "/reset").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.canStepBack").value(false));
        mvc.perform(post(API + "/back").session(session)).andExpect(status().isConflict()).andExpect(jsonPath("$.message").exists());
    }
}
