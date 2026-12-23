package com.oslab.process;

import com.oslab.process.dto.MemoryRequest;
import com.oslab.process.dto.MemoryRequest.Access;
import com.oslab.process.dto.MemoryResult;
import com.oslab.process.service.MemoryService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Arrays;
import java.util.List;
import java.util.Random;

import static com.oslab.process.enums.PageReplacementAlgorithm.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class MemoryTests {
    @Autowired
    private MemoryService service;

    @Autowired
    private MockMvc mvc;

    private List<MemoryResult> compare(int frames, int... pages) {
        var program = Arrays.stream(pages).mapToObj(p -> new Access("READ", p * 1024L)).toList();
        return service.compare(new MemoryRequest(1, 1024, frames, program));
    }

    @Test
    void algorithmsChooseDifferentVictimsForTheSameAccess() {
        var results = compare(3, 0, 1, 2, 0, 3, 1, 4, 0, 3, 2, 0, 1);
        assertThat(results).extracting(MemoryResult::algorithm).containsExactly(OPT, LRU, CLOCK);
        assertThat(results).extracting(r -> r.steps().get(4).access().getEvictedPage()).containsExactly(2L, 1L, 0L);
        assertThat(results).extracting(MemoryResult::faultCount).containsExactly(7L, 10L, 8L);
        for (var result : results) {
            assertThat(result.faultRate()).isEqualTo(result.faultCount() / 12.0);
            assertThat(result.replacementCount()).isEqualTo(result.faultCount() - 3);
            assertThat(result.releasedFrames()).containsExactly(0, 1, 2);
        }
    }

    @Test
    void offsetsDirtyBitsAndReleaseSurviveReplay() {
        var request = new MemoryRequest(1, 1024, 1, List.of(
                new Access("WRITE", 2049L), new Access("READ", 3071L),
                new Access("READ", 1024L), new Access("READ", 2049L)));
        for (var result : service.compare(request)) {
            var steps = result.steps();
            assertThat(steps.get(0).access().getPhysicalAddress()).isEqualTo(1);
            assertThat(steps.get(1).access().getOffset()).isEqualTo(1023);
            assertThat(steps.get(1).access().isPageFault()).isFalse();
            assertThat(steps.get(1).frames().get(0).dirty()).isTrue();
            assertThat(steps.get(2).access().isWriteBack()).isTrue();
            assertThat(steps.get(2).access().getEvictedPage()).isEqualTo(2);
            assertThat(steps.get(3).access().isPageFault()).isTrue();
            assertThat(steps.get(3).frames().get(0).dirty()).isFalse();
            assertThat(result.writeBackCount()).isOne();
            assertThat(result.releasedFrames()).containsExactly(0);
        }
    }

    @Test
    void clockWrapsAndHitsRestoreReferenceWithoutAdvancingHand() {
        var steps = compare(3, 0, 1, 2, 3, 1, 4).get(2).steps();
        assertThat(steps).extracting(MemoryResult.Step::hand).containsExactly(1, 2, 0, 1, 1, 0);
        assertThat(steps.get(2).frames()).allMatch(MemoryResult.Frame::referenced);
        assertThat(steps.get(3).frames()).extracting(MemoryResult.Frame::referenced).containsExactly(true, false, false);
        assertThat(steps.get(4).frames()).extracting(MemoryResult.Frame::referenced).containsExactly(true, true, false);
        assertThat(steps.get(5).access().getEvictedPage()).isEqualTo(2);
    }

    @Test
    void optimalBreaksNeverUsedTiesByFrameAndFreeFramesComeFirst() {
        var optimal = compare(2, 0, 1, 2).get(0);
        assertThat(optimal.steps().get(2).access().getFrameNumber()).isZero();
        for (var result : compare(4, 0, 0, 1, 1)) {
            assertThat(result.faultCount()).isEqualTo(2);
            assertThat(result.replacementCount()).isZero();
            assertThat(result.releasedFrames()).containsExactly(0, 1);
        }
    }

    @Test
    void randomTracesMaintainUniqueMappingsAndOptimalFaultBound() {
        var random = new Random(42);
        for (int trial = 0; trial < 30; trial++) {
            int capacity = 1 + random.nextInt(6);
            var results = compare(capacity, random.ints(30, 0, 9).toArray());
            for (var result : results) {
                assertThat(result.faultCount()).isGreaterThanOrEqualTo(results.get(0).faultCount());
                for (var step : result.steps()) {
                    assertThat(step.frames()).hasSizeLessThanOrEqualTo(capacity);
                    assertThat(step.frames()).extracting(MemoryResult.Frame::pageNumber).doesNotHaveDuplicates();
                    assertThat(step.frames()).extracting(MemoryResult.Frame::number).doesNotHaveDuplicates();
                    assertThat(step.frames()).anyMatch(f -> f.number() == step.access().getFrameNumber()
                            && f.pageNumber() == step.access().getPageNumber());
                }
            }
        }
    }

    @Test
    void endpointChecksBoundsAndUsesLongVirtualAddresses() throws Exception {
        String body = """
                {"memoryMb":65536,"pageSize":1024,"frameCount":3,
                "instructions":[{"type":"READ","virtualAddress":68719476735}]}
                """;
        for (String invalid : List.of(body.replace("68719476735", "68719476736"), body.replace("READ", "COMPUTE"),
                body.replace("68719476735", "-1"), body.replace("1024", "1.5"), body.replace("1024", "0"),
                body.replace(":3,", ":33,"), body.replaceFirst("\\[.*]", "[]"), body.replaceFirst("\\[.*]", "[null]"))) {
            mvc.perform(post("/api/memory/compare").contentType(APPLICATION_JSON).content(invalid))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isNotEmpty());
        }
        mvc.perform(post("/api/memory/compare").contentType(APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].steps[0].access.physicalAddress").value(1023))
                .andExpect(jsonPath("$[0].steps[0].access.pageNumber").value(67108863))
                .andExpect(jsonPath("$[0].releasedFrames[0]").value(0));
    }
}
