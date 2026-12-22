package com.oslab.process;

import com.oslab.process.algorithm.scheduling.SchedulingStrategy;
import com.oslab.process.dto.CreateProcess;
import com.oslab.process.entity.ProcessControlBlock;
import com.oslab.process.service.impl.ProcessServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Collections;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class ProcessConfigTests {
    private static final String API = "/api/processes";
    private static final String CONFIG = API + "/config";
    private static final String ROW = """
            {"name":"文件读取","priority":1,"totalTime":6,"memoryMb":64}""";
    private final MockHttpSession session = new MockHttpSession();

    @Autowired
    private MockMvc mvc;

    private byte[] snapshot() throws Exception {
        return mvc.perform(get(API).session(session)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
    }

    @Test
    void exportsOnlyInputsAndRestartsInCreationOrder() throws Exception {
        byte[] before = snapshot();
        var file = mvc.perform(get(CONFIG).session(session))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=processes.json"))
                .andExpect(jsonPath("$.processes.length()").value(5))
                .andExpect(jsonPath("$.processes[2].name").value("文件读取"))
                .andExpect(jsonPath("$.processes[0].pid").doesNotExist())
                .andExpect(jsonPath("$.processes[0].state").doesNotExist())
                .andExpect(jsonPath("$.processes[0].runTime").doesNotExist())
                .andReturn().getResponse().getContentAsByteArray();
        mvc.perform(post(CONFIG + "/preview").session(session).contentType(APPLICATION_JSON).content(file))
                .andExpect(status().isOk()).andExpect(content().bytes(file));
        assertThat(snapshot()).isEqualTo(before);
        mvc.perform(put(CONFIG).session(session).contentType(APPLICATION_JSON).content(file))
                .andExpect(status().isOk()).andExpect(jsonPath("$.clock").value(0))
                .andExpect(jsonPath("$.sliceUsed").value(0))
                .andExpect(jsonPath("$.processes[0].state").value("RUNNING"))
                .andExpect(jsonPath("$.processes[2].state").value("READY"))
                .andExpect(jsonPath("$.processes[2].runTime").value(0))
                .andExpect(jsonPath("$.ready").value(org.hamcrest.Matchers.contains(2, 3, 4, 5)));
        mvc.perform(get(CONFIG).session(session)).andExpect(content().bytes(file));
        mvc.perform(post(API).session(session).contentType(APPLICATION_JSON).content(ROW))
                .andExpect(jsonPath("$.processes[5].pid").value(6));
    }

    @Test
    void rejectsInvalidRowsWithoutPartialReplacement() throws Exception {
        byte[] before = snapshot();
        for (var row : List.of("null", "{}", ROW.replace("文件读取", " "),
                ROW.replace("文件读取", "十".repeat(25)), ROW.replace("\"文件读取\"", "42"),
                ROW.replace(":1,", ":11,"), ROW.replace(":6,", ":0,"),
                ROW.replace("64", "65537"), ROW.replace("64", "1.2"),
                ROW.replace("64", "\"64\""), ROW.replace("64", "64,\"pid\":42"),
                ROW.replace("64", "64,\"memoryMb\":128"))) {
            String body = "{\"processes\":[" + ROW + "," + row + "]}";
            mvc.perform(put(CONFIG).session(session).contentType(APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isNotEmpty());
        }
        assertThat(snapshot()).isEqualTo(before);
    }

    @Test
    void validatesListSizeAndRejectsMalformedFiles() throws Exception {
        String hundred = String.join(",", Collections.nCopies(100, ROW));
        for (String body : List.of("null", "[]", "{", "{}", "{\"processes\":[]}",
                "{\"processes\":[" + ROW + "]} {}",
                "{\"processes\":[" + hundred + "," + ROW + "]}")) {
            mvc.perform(post(CONFIG + "/preview").session(session).contentType(APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(put(CONFIG).session(session).contentType(APPLICATION_JSON)
                .content("{\"processes\":[" + hundred + "]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.processes.length()").value(100));
        mvc.perform(post(API).session(session).contentType(APPLICATION_JSON).content(ROW))
                .andExpect(status().isConflict());
        mvc.perform(delete(API).session(session));
        mvc.perform(get(CONFIG).session(session)).andExpect(status().isConflict());
    }

    @Test
    void delegatesSelectionAndPreemptionToStrategy() {
        SchedulingStrategy lastFirst = new SchedulingStrategy() {
            public ProcessControlBlock selectNext(List<ProcessControlBlock> ready) {
                return ready.get(ready.size() - 1);
            }
            public boolean shouldYield(int sliceUsed) { return sliceUsed >= quantum(); }
            public int quantum() { return 2; }
        };
        var service = new ProcessServiceImpl(lastFirst);
        service.clear();
        service.create(new CreateProcess("A", 1, 4, 32));
        service.create(new CreateProcess("B", 1, 4, 32));
        assertThat(service.step().sliceUsed()).isOne();
        var view = service.step();
        assertThat(view.sliceUsed()).isZero();
        assertThat(view.ready()).containsExactly(2);
        assertThat(view.quantum()).isEqualTo(2);
    }
}
