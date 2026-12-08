package vn.conan.modules.assistant.domain;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

public final class KnowledgeSearch {
  private KnowledgeSearch() {}

  public record Hit(String title, String source, String excerpt, double score) {}

  public static String fold(String text) {
    return Normalizer.normalize(text.toLowerCase(Locale.ROOT).replace('đ', 'd'), Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "")
        .replaceAll("[^a-z0-9]+", " ")
        .trim();
  }

  static double[] vector(String text) {
    var vector = new double[512];
    String folded = fold(text);
    if (folded.isEmpty()) return vector;
    String previous = "";
    for (String word : folded.split(" ")) {
      vector[Math.floorMod(word.hashCode(), vector.length)]++;
      if (!previous.isEmpty()) {
        vector[Math.floorMod((previous + " " + word).hashCode(), vector.length)] += 1.4;
      }
      previous = word;
    }
    double norm = Math.sqrt(Arrays.stream(vector).map(value -> value * value).sum());
    if (norm > 0) {
      for (int i = 0; i < vector.length; i++) vector[i] /= norm;
    }
    return vector;
  }

  public static List<Hit> search(String question, List<Document> documents) {
    double[] query = vector(question);
    String normalized = " " + fold(question) + " ";
    var hits = new ArrayList<Hit>();
    for (Document doc : documents) {
      String title = fold(doc.title());
      double titleScore = !title.isEmpty() && normalized.contains(" " + title + " ") ? 1 : 0;
      for (int start = 0; start < doc.body().length(); start += 540) {
        String part = doc.body().substring(start, Math.min(start + 640, doc.body().length()));
        double[] indexed = vector(doc.title() + " " + part);
        double score = titleScore;
        for (int i = 0; i < indexed.length; i++) score += indexed[i] * query[i];
        if (score >= .17) hits.add(new Hit(doc.title(), doc.source(), part, score));
      }
    }
    return hits.stream().sorted(Comparator.comparingDouble(Hit::score).reversed()).limit(3).toList();
  }
}
