import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TypeSanctionsComponent } from './type-sanctions.component';

describe('TypeSanctionsComponent', () => {
  let component: TypeSanctionsComponent;
  let fixture: ComponentFixture<TypeSanctionsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TypeSanctionsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TypeSanctionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
