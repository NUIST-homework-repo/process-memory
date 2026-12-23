package com.oslab.process;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.oslab.process.dto.IntegratedRequest;
import com.oslab.process.dto.IntegratedRequest.Job;
import com.oslab.process.dto.IntegratedRequest.Operation;
import com.oslab.process.dto.IntegratedResult;
import com.oslab.process.enums.PageReplacementAlgorithm;
import com.oslab.process.enums.SchedulingAlgorithm;
import com.oslab.process.service.IntegratedService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Collections;
import java.util.List;

import static com.oslab.process.enums.InstructionType.*;
import static com.oslab.process.enums.PageReplacementAlgorithm.*;
import static com.oslab.process.enums.SchedulingAlgorithm.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class IntegratedTests {
    @Autowired private IntegratedService service;
    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper mapper;

    private final Operation write = new Operation(WRITE, 12L);
    private final Operation read = new Operation(READ, 16L);
    private final Operation next = new Operation(READ, 1025L);
    private final Operation compute = new Operation(COMPUTE, null);

    @Test
    void allCombinationsKeepCpuAndMemoryOnTheSameClock() {
        var jobs = List.of(new Job("A", 0, 2, 15, List.of(write, next, compute, read)),
                new Job("B", 1, 1, 4, List.of(read, next, read)));
        for (var scheduling : SchedulingAlgorithm.values()) {
            for (var replacement : PageReplacementAlgorithm.values()) {
                var run = service.run(new IntegratedRequest(scheduling, replacement, 1, 1024, 2, jobs));
                assertThat(run.steps()).hasSize(7);
                assertThat(run.metrics().getCompletedCount()).isEqualTo(2);
                assertThat(run.metrics().getAccessCount()).isEqualTo(6);
                assertThat(run.metrics().getAverageTurnaroundTime()).isEqualTo(run.schedule().averageTurnaroundTime());
                assertThat(run.steps().get(6).frames()).isEmpty();
                assertThat(run.steps().get(0).hand()).isEqualTo(replacement == CLOCK ? 1 : null);
                for (var slice : run.schedule().timeline()) {
                    for (int t = slice.getStartTime(); t < slice.getEndTime(); t++) {
                        var step = run.steps().get(t);
                        assertThat(step.startTime()).isEqualTo(t);
                        assertThat(step.endTime()).isEqualTo(t + 1);
                        assertThat(step.pid()).isEqualTo(slice.getPid());
                        if (step.access() != null) {
                            assertThat(step.access().getClock()).isEqualTo(t);
                            assertThat(step.access().getPid()).isEqualTo(step.pid());
                        }
                    }
                }
            }
        }
    }

    @Test
    void samePageNumberBelongsToDifferentProcessesAndOptUsesGlobalFuture() {
        var jobs = List.of(new Job("A", 0, 1, null, List.of(write, next, read)),
                new Job("B", 0, 1, null, List.of(read, compute, read)));
        var opt = service.run(new IntegratedRequest(RR, OPT, 1, 1024, 2, jobs));
        var lru = service.run(new IntegratedRequest(RR, LRU, 1, 1024, 2, jobs));
        var frames = opt.steps().get(1).frames();
        assertThat(frames).extracting(IntegratedResult.Frame::pid).containsExactly(1, 2);
        assertThat(frames).extracting(IntegratedResult.Frame::pageNumber).containsExactly(0L, 0L);
        assertThat(opt.steps().get(2).access().getEvictedPid()).isEqualTo(2);
        assertThat(opt.steps().get(4).access().isPageFault()).isFalse();
        assertThat(opt.steps().get(4).releasedFrames()).containsExactly(0, 1);
        assertThat(lru.steps().get(2).access().getEvictedPid()).isEqualTo(1);
        assertThat(lru.steps().get(2).access().isWriteBack()).isTrue();
        assertThat(lru.writeBackCount()).isOne();
        assertThat(lru.steps().get(4).access().isPageFault()).isTrue();
        assertThat(lru.steps().get(4).releasedFrames()).containsExactly(0, 1);
    }

    @Test
    void lastInstructionCanEvictAnotherProcessThenReleaseTheNewPage() {
        var jobs = List.of(new Job("A", 0, 1, null, List.of(write, read)),
                new Job("B", 1, 1, null, List.of(read)));
        var rr = service.run(new IntegratedRequest(RR, CLOCK, 1, 1024, 1, jobs));
        var fcfs = service.run(new IntegratedRequest(FCFS, CLOCK, 1, 1024, 1, jobs));
        var last = rr.steps().get(1);
        assertThat(last.access().getEvictedPid()).isEqualTo(1);
        assertThat(last.access().isWriteBack()).isTrue();
        assertThat(last.releasedFrames()).containsExactly(0);
        assertThat(last.frames()).isEmpty();
        assertThat(rr.steps().get(2).access().getEvictedPid()).isNull();
        assertThat(rr.metrics().getFaultCount()).isEqualTo(3);
        assertThat(fcfs.metrics().getFaultCount()).isEqualTo(2);
        assertThat(fcfs.replacementCount()).isZero();
    }

    @Test
    void idleGapsAreSingleStepsAndComputeDoesNotAccessMemory() {
        var jobs = List.of(new Job("A", 2, 1, null, List.of(compute)),
                new Job("B", 999999, 1, null, List.of(compute)));
        var result = service.run(new IntegratedRequest(SJF, OPT, 2, 1024, 1, jobs));
        assertThat(result.steps()).extracting(IntegratedResult.Step::pid).containsExactly(null, 1, null, 2);
        assertThat(result.steps()).extracting(IntegratedResult.Step::endTime).containsExactly(2, 3, 999999, 1000000);
        assertThat(result.metrics().getFaultRate()).isZero();
        assertThat(result.metrics().getAccessCount()).isZero();
    }

    @Test
    void instructionBudgetIsSharedByAllProcesses() throws Exception {
        var job = new Job("A", 0, 1, null, Collections.nCopies(256, compute));
        var extra = new Job("B", 1, 1, null, List.of(read));
        var request = new IntegratedRequest(FCFS, OPT, 2, 1024, 3, List.of(job, job, extra));
        mvc.perform(post("/api/integrated/run").contentType(APPLICATION_JSON).content(mapper.writeValueAsBytes(request)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("所有进程合计最多 512 条指令"));
    }

    @Test
    void endpointChecksInstructionAndProcessBounds() throws Exception {
        String body = """
                {"scheduling":"RR","replacement":"LRU","quantum":2,"pageSize":1024,"frameCount":3,
                "processes":[{"name":"A","arrivalTime":1,"memoryMb":1,
                "instructions":[{"type":"READ","virtualAddress":1048575},{"type":"COMPUTE"}]}]}
                """;
        String repeated = "{\"type\":\"COMPUTE\"},".repeat(256);
        for (var invalid : List.of(body.replace("RR", "EDF"), body.replace("RR", "LLF"),
                body.replace("1048575", "1048576"), body.replace("1048575", "-1"),
                body.replace("1048575", "null"), body.replace("READ", "COMPUTE"),
                body.replace("\"arrivalTime\":1", "\"arrivalTime\":1,\"deadline\":0"),
                body.replace("1024", "1.2"), body.replace("LRU", "UNKNOWN"),
                body.replace("\"RR\"", "0"), body.replace("\"READ\"", "1"),
                body.replace("{\"type\":\"READ\"", repeated + repeated + "{\"type\":\"READ\""),
                body.replace("\"processes\":[", "\"processes\":[null,"))) {
            mvc.perform(post("/api/integrated/run").contentType(APPLICATION_JSON).content(invalid))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isNotEmpty());
        }
        mvc.perform(post("/api/integrated/run").contentType(APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.steps.length()").value(3))
                .andExpect(jsonPath("$.steps[1].frames[0].pid").value(1))
                .andExpect(jsonPath("$.steps[1].access.physicalAddress").value(1023))
                .andExpect(jsonPath("$.steps[2].releasedFrames[0]").value(0));
    }
}
