package com.oslab.process;

import com.oslab.process.dto.ScheduleRequest;
import com.oslab.process.dto.ScheduleRequest.Job;
import com.oslab.process.dto.ScheduleResult;
import com.oslab.process.enums.SchedulingAlgorithm;
import com.oslab.process.service.SchedulingService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Random;

import static com.oslab.process.enums.SchedulingAlgorithm.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class SchedulingTests {
    @Autowired
    private SchedulingService service;

    @Autowired
    private MockMvc mvc;

    private ScheduleResult run(SchedulingAlgorithm algorithm, int quantum, Job... jobs) {
        return service.compare(new ScheduleRequest(quantum, List.of(jobs))).stream()
                .filter(result -> result.algorithm() == algorithm).findFirst().orElseThrow();
    }

    private List<String> trace(ScheduleResult result) {
        return result.timeline().stream()
                .map(s -> s.getPid() + "@" + s.getStartTime() + "-" + s.getEndTime()).toList();
    }

    @Test
    void fcfsSortsArrivalsStablyAndSkipsIdleTime() {
        var result = run(FCFS, 2, new Job("A", 6, 1, 7), new Job("B", 1, 2, 3), new Job("C", 1, 1, 3));
        assertThat(trace(result)).containsExactly("null@0-1", "2@1-3", "3@3-4", "null@4-6", "1@6-7");
        assertThat(result.averageTurnaroundTime()).isEqualTo(2);
        assertThat(result.averageWeightedTurnaroundTime()).isCloseTo(5.0 / 3, within(1e-8));
        assertThat(result.missedDeadlines()).isOne();
    }

    @Test
    void sjfUsesOnlyArrivedJobsAndNeverInterruptsTheCurrentJob() {
        var result = run(SJF, 2, new Job("A", 0, 5, 9), new Job("B", 1, 3, 9), new Job("C", 2, 1, 9));
        assertThat(trace(result)).containsExactly("1@0-5", "3@5-6", "2@6-9");
    }

    @Test
    void rrEnqueuesBoundaryArrivalsBeforeTheExpiredJob() {
        Job a = new Job("A", 0, 4, 5);
        Job b = new Job("B", 2, 1, 4);
        assertThat(trace(run(RR, 2, a, b))).containsExactly("1@0-2", "2@2-3", "1@3-5");
        assertThat(trace(run(RR, 3, a, b))).containsExactly("1@0-3", "2@3-4", "1@4-5");
    }

    @Test
    void edfPreemptsOnlyForStrictlyEarlierDeadlines() {
        var result = run(EDF, 2, new Job("A", 0, 4, 7), new Job("B", 1, 1, 7), new Job("C", 2, 2, 4));
        assertThat(trace(result)).containsExactly("1@0-2", "3@2-4", "1@4-6", "2@6-7");
        assertThat(result.missedDeadlines()).isZero();
    }

    @Test
    void llfReevaluatesEvenWithoutNewArrivalsAndFinishesLateJobs() {
        var result = run(LLF, 2, new Job("A", 0, 3, 3), new Job("B", 0, 2, 3));
        assertThat(trace(result)).containsExactly("1@0-2", "2@2-4", "1@4-5");
        assertThat(result.missedDeadlines()).isEqualTo(2);
    }

    @Test
    void allAlgorithmsConserveCpuTimeAndRespectArrivalAndCompletion() {
        Random random = new Random(42);
        for (int round = 0; round < 40; round++) {
            List<Job> jobs = random.ints(8, 0, 20).mapToObj(t ->
                    new Job("测试", t, 1 + random.nextInt(10), t + random.nextInt(20))).toList();
            var results = service.compare(new ScheduleRequest(1 + random.nextInt(4), jobs));
            assertThat(results).hasSize(5);
            for (var result : results) {
                int[] used = new int[jobs.size()];
                int[] finish = new int[jobs.size()];
                int clock = 0;
                for (var slice : result.timeline()) {
                    assertThat(slice.getStartTime()).isEqualTo(clock);
                    clock = slice.getEndTime();
                    if (slice.getPid() != null) {
                        int index = slice.getPid() - 1;
                        assertThat(slice.getStartTime()).isGreaterThanOrEqualTo(jobs.get(index).arrivalTime());
                        used[index] += clock - slice.getStartTime();
                        finish[index] = clock;
                    }
                }
                for (int i = 0; i < jobs.size(); i++) {
                    assertThat(used[i]).isEqualTo(jobs.get(i).totalTime());
                    assertThat(finish[i]).isEqualTo(result.processes().get(i).finishTime());
                }
            }
        }
    }

    @Test
    void compareEndpointRejectsBadInputAndReturnsFiveTraces() throws Exception {
        String request = """
                {"quantum":2,"processes":[{"name":"进程","arrivalTime":1,"totalTime":3,"deadline":5}]}
                """;
        for (String body : List.of(request.replace(":2,", ":0,"), request.replace(":3,", ":1.5,"),
                request.replace(":5}", ":0}"), request.replace("进程", " "), "{\"quantum\":2,\"processes\":[]}")) {
            mvc.perform(post("/api/scheduling/compare").contentType(APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isNotEmpty());
        }
        mvc.perform(post("/api/scheduling/compare").contentType(APPLICATION_JSON).content(request))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(5))
                .andExpect(jsonPath("$[0].processes[0].finishTime").value(4))
                .andExpect(jsonPath("$[0].averageWeightedTurnaroundTime").value(1.0));
    }
}
