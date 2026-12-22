package com.oslab.process.tools;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonMappingException;
import com.fasterxml.jackson.databind.MapperFeature;
import com.fasterxml.jackson.databind.cfg.CoercionAction;
import com.fasterxml.jackson.databind.cfg.CoercionInputShape;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.databind.type.LogicalType;
import com.oslab.process.dto.ProcessConfig;
import jakarta.validation.Validator;
import org.springframework.stereotype.Component;

import java.io.IOException;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

/** 预览和导入共用同一套校验规则，解析过程不会修改模拟状态。 */
@Component
public class ProcessConfigReader {
    private final Validator validator;
    private final JsonMapper mapper = JsonMapper.builder()
            .enable(JsonParser.Feature.STRICT_DUPLICATE_DETECTION)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS,
                    DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES,
                    DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES)
            .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
            .disable(MapperFeature.ALLOW_COERCION_OF_SCALARS)
            .withCoercionConfig(LogicalType.Textual, config -> config
                    .setCoercion(CoercionInputShape.Integer, CoercionAction.Fail)
                    .setCoercion(CoercionInputShape.Float, CoercionAction.Fail)
                    .setCoercion(CoercionInputShape.Boolean, CoercionAction.Fail))
            .build();

    public ProcessConfigReader(Validator validator) {
        this.validator = validator;
    }

    public ProcessConfig read(byte[] content) {
        if (content.length > 1024 * 1024) {
            throw new SimulationException(BAD_REQUEST, "配置文件不能超过 1 MB");
        }
        ProcessConfig config;
        try {
            config = mapper.readValue(content, ProcessConfig.class);
        } catch (JsonMappingException error) {
            String position = error.getPath().stream().filter(ref -> ref.getIndex() >= 0)
                    .map(ref -> "第 " + (ref.getIndex() + 1) + " 个进程的").findFirst().orElse("");
            throw new SimulationException(BAD_REQUEST, position + "配置格式有误，请检查字段名称和数据类型");
        } catch (IOException error) {
            throw new SimulationException(BAD_REQUEST, "无法解析 JSON，请检查文件内容及是否有重复字段");
        }
        if (config == null || config.processes() == null || config.processes().isEmpty()
                || config.processes().size() > ProcessConfig.MAX_PROCESSES) {
            throw new SimulationException(BAD_REQUEST, "processes 列表应包含 1 至 100 个进程");
        }
        for (int i = 0; i < config.processes().size(); i++) {
            var input = config.processes().get(i);
            String position = "第 " + (i + 1) + " 个进程";
            if (input == null) {
                throw new SimulationException(BAD_REQUEST, position + "不能为空");
            }
            var errors = validator.validate(input);
            if (!errors.isEmpty()) {
                throw new SimulationException(BAD_REQUEST, position + "，" + errors.iterator().next().getMessage());
            }
        }
        return config;
    }
}
