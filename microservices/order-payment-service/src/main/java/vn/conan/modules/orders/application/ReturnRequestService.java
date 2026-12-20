package vn.conan.modules.orders.application;

import java.util.List;
import vn.conan.modules.orders.api.ReturnDecisionRequest;
import vn.conan.modules.orders.api.ReturnRequestDto;
import vn.conan.modules.orders.api.ReturnResponse;

public interface ReturnRequestService {
  ReturnResponse create(String owner, ReturnRequestDto request);

  List<ReturnResponse> adminList();

  ReturnResponse approve(int id, ReturnDecisionRequest request, String actor);

  ReturnResponse reject(int id, ReturnDecisionRequest request, String actor);

  ReturnResponse markRefunded(int id, ReturnDecisionRequest request, String actor);
}
